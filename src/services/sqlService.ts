import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';
import { config, Config } from './configService';
import { MemoryStatus } from '../models/memoryStatus';
import {
    assertCanWriteMemory,
    assertCanWriteMemoryForEnvironment,
    parseMemoryDataEnvironment,
} from './memoryEnvironmentService';

const SCHEMA_VERSION = 1;

export interface Memory {
    content: string;
    description?: string;
    tags?: string[];
    category?: string;
}

export interface TagSuggestion {
    id: number;
    tagText: string;
    lastUpdated: string;
    created: string;
}

export interface MemoryPopulationValidationResult {
    totalCount: number;
    expectedCount?: number;
    missingGraphIds: number;
    missingVectorIds: number;
    mismatchedRelationIds: number;
    missingRelationRows: number;
    invalidMemoryIds: number[];
    isValid: boolean;
}

export class SqlService {
    private db!: sqlite3.Database;
    private initializationPromise?: Promise<void>;
    private isClosed: boolean = true;

    constructor(private readonly cfg: Config = config, db?: sqlite3.Database) {
        if (db) {
            this.db = db;
            this.isClosed = false;
        }
    }

    private async openConnection(): Promise<void> {
        const dbPath = this.cfg.SQLITE_DB_PATH;
        const env = parseMemoryDataEnvironment(this.cfg.MEMORY_DATA_ENV);
        const canCreate = env !== 'production' || this.cfg.MEMORY_ALLOW_PRODUCTION_WRITES;
        if (canCreate && dbPath !== ':memory:') {
            fs.mkdirSync(path.dirname(dbPath), { recursive: true });
        }
        const mode = canCreate ? sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE : sqlite3.OPEN_READONLY;
        await new Promise<void>((resolve, reject) => {
            this.db = new sqlite3.Database(dbPath, mode, error => error ? reject(error) : resolve());
        });
        this.isClosed = false;
    }

    private async connectAndMigrate(): Promise<void> {
        if (this.isClosed) await this.openConnection();
        this.db.configure('busyTimeout', 5000);
        await this.runRaw('PRAGMA foreign_keys = ON');
        if (await this.schemaIsCurrent()) return;

        assertCanWriteMemoryForEnvironment(
            'SqlService.migrateSchema',
            parseMemoryDataEnvironment(this.cfg.MEMORY_DATA_ENV),
            this.cfg.MEMORY_ALLOW_PRODUCTION_WRITES,
        );
        await this.runRaw('BEGIN IMMEDIATE');
        try {
            // Another process may have migrated while this connection waited for the lock.
            if (!(await this.schemaIsCurrent())) {
                await this.migrateToVersionOne();
                await this.runRaw(`PRAGMA user_version = ${SCHEMA_VERSION}`);
            }
            await this.runRaw('COMMIT');
        } catch (error) {
            await this.runRaw('ROLLBACK');
            throw error;
        }
    }

    private async schemaIsCurrent(): Promise<boolean> {
        const version = (await this.getRaw<{ user_version: number }>('PRAGMA user_version'))?.user_version;
        if (version === 0) return false;
        if (version === SCHEMA_VERSION) return true;
        throw new Error(`Unsupported MemoryApi SQLite schema version: ${version}`);
    }

    private async migrateToVersionOne(): Promise<void> {
        await this.runRaw(`CREATE TABLE IF NOT EXISTS Memories (
            ID INTEGER PRIMARY KEY AUTOINCREMENT,
            Content TEXT NOT NULL,
            Description TEXT,
            Tags TEXT,
            Category TEXT,
            Created TEXT NOT NULL,
            LastUpdated TEXT NOT NULL,
            Status TEXT NOT NULL DEFAULT 'draft',
            Deleted BOOLEAN DEFAULT 0,
            IngestionBatchId TEXT,
            UserReviewed TEXT,
            Tools TEXT,
            Projects TEXT
        )`);
        const columns = new Set((await this.allRaw<{ name: string }>('PRAGMA table_info(Memories)'))
            .map(column => column.name.toLowerCase()));
        for (const column of ['IngestionBatchId', 'UserReviewed', 'Tools', 'Projects']) {
            if (!columns.has(column.toLowerCase())) {
                await this.runRaw(`ALTER TABLE Memories ADD COLUMN ${column} TEXT`);
            }
        }
        await this.runRaw(`CREATE TABLE IF NOT EXISTS MemoryDatabaseRelations (
            MemoryId INTEGER PRIMARY KEY,
            GraphId TEXT,
            VectorId TEXT,
            FOREIGN KEY (MemoryId) REFERENCES Memories(ID) ON DELETE CASCADE
        )`);
        await this.runRaw(`CREATE TABLE IF NOT EXISTS TagSuggestions (
            ID INTEGER PRIMARY KEY AUTOINCREMENT,
            TagText TEXT NOT NULL UNIQUE,
            Count INTEGER NOT NULL DEFAULT 0,
            Active BOOLEAN NOT NULL DEFAULT 1,
            LastUpdated TEXT NOT NULL,
            Created TEXT NOT NULL
        )`);
        await this.runRaw(`CREATE TABLE IF NOT EXISTS MemorySuggestedTagsRelation (
            MemoryId INTEGER,
            SuggestedTagId INTEGER,
            PRIMARY KEY (MemoryId, SuggestedTagId),
            FOREIGN KEY (MemoryId) REFERENCES Memories(ID) ON DELETE CASCADE,
            FOREIGN KEY (SuggestedTagId) REFERENCES TagSuggestions(ID) ON DELETE CASCADE
        )`);
        await this.runRaw(`CREATE TABLE IF NOT EXISTS SearchHistory (
            ID INTEGER PRIMARY KEY AUTOINCREMENT,
            SearchText TEXT,
            Created TEXT,
            VectorResults TEXT,
            GraphResults TEXT,
            MergePrompt TEXT,
            MergeSummary TEXT,
            ParamLimit INTEGER,
            ScoreThreshold REAL,
            Strategy TEXT,
            Format TEXT,
            Model TEXT,
            ResultCount INTEGER,
            DurationMilliseconds INTEGER
        )`);
        await this.runRaw(`CREATE INDEX IF NOT EXISTS idx_memories_created ON Memories(Created)`);
        await this.runRaw(`CREATE INDEX IF NOT EXISTS idx_tagsuggestions_tagtext ON TagSuggestions(TagText)`);
        await this.runRaw(`CREATE INDEX IF NOT EXISTS idx_memories_ingestionbatchid ON Memories(IngestionBatchId)`);
    }

    public async waitUntilReady(): Promise<void> {
        this.initializationPromise ??= this.connectAndMigrate();
        await this.initializationPromise;
    }

    public async reconnect(): Promise<void> {
        await this.close();
        await this.waitUntilReady();
    }

    private async ensureReady(): Promise<void> {
        if (!this.initializationPromise) throw new Error('SQLite is not initialized');
        await this.initializationPromise;
        if (this.isClosed) throw new Error('SQLite connection is closed');
    }

    // Helper to wrap db.run in a promise during initialization
    private runRaw(sql: string, params: any[] = []): Promise<void> {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function (err) {
                if (err) return reject(err);
                resolve();
            });
        });
    }

    private async run(sql: string, params: any[] = []): Promise<void> {
        await this.ensureReady();
        return this.runRaw(sql, params);
    }

    // Helper to wrap db.run in a promise and return the lastID
    private runInsertRaw(sql: string, params: any[] = []): Promise<number> {
        return new Promise((resolve, reject) => {
            this.db.run(sql, params, function (err) {
                if (err) return reject(err);
                resolve(this.lastID);
            });
        });
    }

    private async runInsert(sql: string, params: any[] = []): Promise<number> {
        await this.ensureReady();
        return this.runInsertRaw(sql, params);
    }

    // Helper to wrap db.get in a promise
    private getRaw<T>(sql: string, params: any[] = []): Promise<T | undefined> {
        return new Promise((resolve, reject) => {
            this.db.get(sql, params, (err, row) => {
                if (err) return reject(err);
                resolve(row as T);
            });
        });
    }

    private async get<T>(sql: string, params: any[] = []): Promise<T | undefined> {
        await this.ensureReady();
        return this.getRaw<T>(sql, params);
    }

    // Helper to wrap db.all in a promise
    private allRaw<T>(sql: string, params: any[] = []): Promise<T[]> {
        return new Promise((resolve, reject) => {
            this.db.all(sql, params, (err, rows) => {
                if (err) return reject(err);
                resolve(rows as T[]);
            });
        });
    }

    private async all<T>(sql: string, params: any[] = []): Promise<T[]> {
        await this.ensureReady();
        return this.allRaw<T>(sql, params);
    }

    public async addMemory(
        content: string,
        description: string,
        tags: string[],
        category: string,
        status: string = MemoryStatus.Draft,
        metadata?: {
            ingestionBatchId?: string;
            userReviewed?: string;
            tools?: string[];
            projects?: string[];
            created?: string;
        }
    ): Promise<number> {
        assertCanWriteMemory('SqlService.addMemory');
        const timestamp = new Date().toISOString();
        const createdAt = metadata?.created ?? timestamp;
        const tagsString = JSON.stringify(tags);
        const toolsString = metadata?.tools ? JSON.stringify(metadata.tools) : null;
        const projectsString = metadata?.projects ? JSON.stringify(metadata.projects) : null;

        try {
            const memoryId = await this.runInsert(
                `INSERT INTO Memories (Content, Description, Tags, Category, Created, LastUpdated, Status, Deleted, IngestionBatchId, UserReviewed, Tools, Projects)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
                [
                    content, description, tagsString, category, createdAt, timestamp, status,
                    metadata?.ingestionBatchId ?? null,
                    metadata?.userReviewed ?? null,
                    toolsString,
                    projectsString
                ]
            );

            // Always create a new record in MemoryDatabaseRelations with null GraphId and VectorId
            await this.run(
                `INSERT INTO MemoryDatabaseRelations (MemoryId, GraphId, VectorId) VALUES (?, NULL, NULL)`,
                [memoryId]
            );

            return memoryId;
        } catch (error) {
            console.error('Error adding memory:', error);
            throw error;
        }
    }



    public async updateMemory(id: number, content: string, description: string, tags: string[], category: string, status?: string): Promise<void> {
        assertCanWriteMemory('SqlService.updateMemory');
        const timestamp = new Date().toISOString();
        const tagsString = JSON.stringify(tags);

        let sql = `UPDATE Memories SET Content = ?, Description = ?, Tags = ?, Category = ?, LastUpdated = ?`;
        const params: any[] = [content, description, tagsString, category, timestamp];

        if (status) {
            sql += `, Status = ?`;
            params.push(status);
        }

        sql += ` WHERE ID = ?`;
        params.push(id);

        try {
            await this.run(sql, params);
        } catch (error) {
            console.error('Error updating memory:', error);
            throw error;
        }
    }

    public async updateMemoryStatus(id: number, status: string): Promise<void> {
        assertCanWriteMemory('SqlService.updateMemoryStatus');
        const timestamp = new Date().toISOString();
        await this.run(`UPDATE Memories SET Status = ?, LastUpdated = ? WHERE ID = ?`, [status, timestamp, id]);
    }

    public async softDeleteMemory(id: number): Promise<void> {
        assertCanWriteMemory('SqlService.softDeleteMemory');
        const timestamp = new Date().toISOString();
        await this.run(`UPDATE Memories SET Deleted = 1, LastUpdated = ? WHERE ID = ?`, [timestamp, id]);
    }

    public async getMemoriesByStatus(status: string): Promise<any[]> {
        return this.all(
            `SELECT m.*
             FROM Memories m
             WHERE m.Status = ? AND m.Deleted = 0
             ORDER BY m.Created DESC`,
            [status]
        );
    }

    /**
     * External IDs (shared by Qdrant and Neo4j) of the memories recall may return.
     * SQLite decides eligibility, so a stale index entry can never expose a draft,
     * rejected, archived or deleted memory. `hiddenCount` is the number of other linked rows.
     */
    public async getRecallableIds(): Promise<{ ids: string[]; hiddenCount: number }> {
        const rows = await this.all<{ VectorId: string; Recallable: number }>(
            `SELECT r.VectorId, (m.Status = ? AND m.Deleted = 0) AS Recallable
             FROM MemoryDatabaseRelations r
             JOIN Memories m ON m.ID = r.MemoryId
             WHERE r.VectorId IS NOT NULL`,
            [MemoryStatus.Stored]
        );
        const ids = rows.filter(row => row.Recallable === 1).map(row => row.VectorId);
        return { ids, hiddenCount: rows.length - ids.length };
    }

    public async updateMemoryRelations(memoryId: number, graphId?: string, vectorId?: string): Promise<void> {
        assertCanWriteMemory('SqlService.updateMemoryRelations');
        const updates: string[] = [];
        const params: any[] = [];

        if (graphId !== undefined) {
            updates.push('GraphId = ?');
            params.push(graphId);
        }
        if (vectorId !== undefined) {
            updates.push('VectorId = ?');
            params.push(vectorId);
        }

        if (updates.length === 0) return;

        params.push(memoryId);
        const sql = `UPDATE MemoryDatabaseRelations SET ${updates.join(', ')} WHERE MemoryId = ?`;

        await this.run(sql, params);
    }

    public async addTagSuggestion(tag: string): Promise<number> {
        assertCanWriteMemory('SqlService.addTagSuggestion');
        const lowerTag = tag.toLowerCase(); // Ensure lowercase
        const timestamp = new Date().toISOString();

        const existing = await this.get<{ ID: number }>(`SELECT ID FROM TagSuggestions WHERE TagText = ?`, [lowerTag]);
        if (existing) {
            await this.run(`UPDATE TagSuggestions SET Count = Count + 1, LastUpdated = ? WHERE ID = ?`, [timestamp, existing.ID]);
            return existing.ID;
        }

        return await this.runInsert(
            `INSERT INTO TagSuggestions (TagText, Created, LastUpdated, Count) VALUES (?, ?, ?, ?)`,
            [lowerTag, timestamp, timestamp, 1]
        );
    }

    public async recordSuggestedTag(memoryId: number, tagId: number): Promise<void> {
        assertCanWriteMemory('SqlService.recordSuggestedTag');
        await this.run(
            `INSERT OR IGNORE INTO MemorySuggestedTagsRelation (MemoryId, SuggestedTagId) VALUES (?, ?)`,
            [memoryId, tagId]
        );
    }

    public async getSuggestedTags(threshold: number = 5): Promise<any[]> {
        return this.all(`SELECT * FROM TagSuggestions WHERE Count >= ? AND Active = 1 ORDER BY Count DESC`, [threshold]);
    }

    public async dismissTagSuggestion(id: number): Promise<void> {
        assertCanWriteMemory('SqlService.dismissTagSuggestion');
        const timestamp = new Date().toISOString();
        await this.run(`UPDATE TagSuggestions SET Active = 0, LastUpdated = ? WHERE ID = ?`, [timestamp, id]);
    }

    public async getMemory(id: number): Promise<any> {
        return this.get(`SELECT * FROM Memories JOIN MemoryDatabaseRelations ON Memories.ID = MemoryDatabaseRelations.MemoryId WHERE Memories.ID = ? AND Memories.Deleted = 0`, [id]);
    }

    public async getMemoryCount(): Promise<number> {
        const row = await this.get<{ count: number }>('SELECT COUNT(*) as count FROM Memories WHERE Deleted = 0');
        return row ? row.count : 0;
    }

    public async addSearchHistory(
        searchText: string,
        vectorResults: any,
        graphResults: any,
        mergePrompt: string,
        mergeSummary: string,
        paramLimit: number,
        scoreThreshold: number,
        strategy: string,
        format: string,
        model: string,
        resultCount: number,
        durationMilliseconds: number
    ): Promise<void> {
        assertCanWriteMemory('SqlService.addSearchHistory');
        const timestamp = new Date().toISOString();
        const vectorResultsStr = JSON.stringify(vectorResults);
        const graphResultsStr = JSON.stringify(graphResults);

        try {
            await this.run(
                `INSERT INTO SearchHistory (
                    SearchText, Created, VectorResults, GraphResults, MergePrompt, MergeSummary,
                    ParamLimit, ScoreThreshold, Strategy, Format, Model, ResultCount, DurationMilliseconds
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    searchText, timestamp, vectorResultsStr, graphResultsStr, mergePrompt, mergeSummary,
                    paramLimit, scoreThreshold, strategy, format, model, resultCount, durationMilliseconds
                ]
            );
        } catch (error) {
            console.error('Error adding search history:', error);
            // We do not throw here to avoid failing the search request just because logging failed? 
            // Or should we throw? Typically logging failure shouldn't crash the app, but let's log it.
        }
    }

    public async getAllMemories(filters?: {
        category?: string;
        status?: MemoryStatus;
    }): Promise<any[]> {
        const conditions: string[] = ['m.Deleted = 0'];
        const params: any[] = [];

        if (filters?.category) {
            conditions.push('m.Category = ?');
            params.push(filters.category);
        }

        if (filters?.status) {
            conditions.push('m.Status = ?');
            params.push(filters.status);
        }

        const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
        return this.all(
            `SELECT m.ID, m.Content, m.Category, m.Tags,
                    m.IngestionBatchId, m.UserReviewed, m.Tools, m.Projects,
                    m.Created, m.LastUpdated, m.Status,
                    r.GraphId, r.VectorId
             FROM Memories m
             LEFT JOIN MemoryDatabaseRelations r ON m.ID = r.MemoryId
             ${where}
             ORDER BY m.Created DESC`,
            params
        );
    }

    public async validateMemoryPopulation(filters?: {
        category?: string;
    }, expectedCount?: number): Promise<MemoryPopulationValidationResult> {
        const memories = await this.getAllMemories(filters);
        const invalidMemoryIds: number[] = [];
        let missingGraphIds = 0;
        let missingVectorIds = 0;
        let mismatchedRelationIds = 0;
        let missingRelationRows = 0;

        for (const memory of memories) {
            const hasGraphId = typeof memory.GraphId === 'string' && memory.GraphId.trim().length > 0;
            const hasVectorId = typeof memory.VectorId === 'string' && memory.VectorId.trim().length > 0;

            if (!hasGraphId && !hasVectorId) {
                missingRelationRows++;
            }
            if (!hasGraphId) {
                missingGraphIds++;
            }
            if (!hasVectorId) {
                missingVectorIds++;
            }
            if (hasGraphId && hasVectorId && memory.GraphId !== memory.VectorId) {
                mismatchedRelationIds++;
            }

            if (!hasGraphId || !hasVectorId || (hasGraphId && hasVectorId && memory.GraphId !== memory.VectorId)) {
                invalidMemoryIds.push(memory.ID);
            }
        }

        const totalCount = memories.length;
        const countMatches = expectedCount === undefined || totalCount === expectedCount;
        const isValid = countMatches
            && missingGraphIds === 0
            && missingVectorIds === 0
            && mismatchedRelationIds === 0
            && missingRelationRows === 0;

        return {
            totalCount,
            expectedCount,
            missingGraphIds,
            missingVectorIds,
            mismatchedRelationIds,
            missingRelationRows,
            invalidMemoryIds,
            isValid
        };
    }

    public async close(): Promise<void> {
        await this.initializationPromise?.catch(() => undefined);
        if (this.isClosed) {
            this.initializationPromise = undefined;
            return;
        }

        await new Promise<void>((resolve, reject) => {
            this.db.close((err) => {
                if (err) {
                    console.error('Error closing database:', err.message);
                    reject(err);
                    return;
                }
                resolve();
            });
        });

        this.isClosed = true;
        this.initializationPromise = undefined;
    }
}

export const sqlService = new SqlService();
