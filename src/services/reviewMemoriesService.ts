import { Memory } from '../models/memory';
import { MemoryCategory } from '../models/memoryCategory';
import { MemoryStatus } from '../models/memoryStatus';
import { MemoryRAGSystem } from './memoryRAGSystem';
import { SqlService } from './sqlService';
import { LoggingService } from './loggingService';
import { config } from './configService';
import fs from 'fs/promises';

export interface MemoryQueueItem extends Memory {
    id: string; // Maintain ID as string for frontend compatibility, though SQL uses int
    addedAt: string;
}

export class ReviewMemoriesService {
    private memorySystem: MemoryRAGSystem;
    private sqlService: SqlService;
    private logger: LoggingService;

    constructor(memorySystem: MemoryRAGSystem) {
        this.memorySystem = memorySystem;
        this.sqlService = this.memorySystem.getSqlService();
        this.logger = new LoggingService();
    }

    private toQueueItem(row: any): MemoryQueueItem {
        return {
            id: row.ID.toString(),
            Content: row.Content,
            Description: row.Description,
            Category: row.Category as MemoryCategory,
            Tags: JSON.parse(row.Tags || '[]'),
            Tools: JSON.parse(row.Tools || '[]'),
            Projects: JSON.parse(row.Projects || '[]'),
            addedAt: row.Created,
            LastUpdated: row.LastUpdated
        };
    }

    /** The queue holds drafts only: a stored memory must not be edited or committed through it. */
    private async getDraft(id: string): Promise<any | null> {
        const memoryId = parseInt(id, 10);
        if (isNaN(memoryId)) return null;
        const row = await this.sqlService.getMemory(memoryId);
        return row?.Status === MemoryStatus.Draft ? row : null;
    }

    async getQueue(): Promise<MemoryQueueItem[]> {
        const rows = await this.sqlService.getMemoriesByStatus(MemoryStatus.Draft);
        return rows.map(row => this.toQueueItem(row));
    }

    async addToQueue(memory: Memory): Promise<MemoryQueueItem> {
        // Generate metadata
        await this.memorySystem.loadInferenceModel();
        const prepared = await this.memorySystem.summarizeClassifyAndPrepareMemory(memory);

        const memoryId = await this.sqlService.addMemory(
            memory.Content,
            prepared.description,
            prepared.tagsList,
            prepared.category,
            MemoryStatus.Draft,
            { tools: prepared.tools, projects: prepared.projects }
        );

        // Fetch back to confirm data
        return this.toQueueItem(await this.sqlService.getMemory(memoryId));
    }

    async updateQueueItem(id: string, updates: Partial<MemoryQueueItem>): Promise<MemoryQueueItem | null> {
        const current = await this.getDraft(id);
        if (!current) return null;

        // Status, tools and projects are left as they are.
        await this.sqlService.updateMemory(
            current.ID,
            updates.Content ?? current.Content,
            updates.Description ?? current.Description,
            updates.Tags ?? JSON.parse(current.Tags || '[]'),
            updates.Category ?? current.Category
        );

        return this.toQueueItem(await this.sqlService.getMemory(current.ID));
    }

    async deleteFromQueue(id: string): Promise<boolean> {
        const draft = await this.getDraft(id);
        if (!draft) return false;

        await this.sqlService.softDeleteMemory(draft.ID);
        if (draft.VectorId) {
            // Seeded drafts are already indexed. Recall ignores deleted rows, so a failed cleanup is harmless.
            try {
                await this.memorySystem.deleteMemory(draft.VectorId);
            } catch (error) {
                this.logger.error(`[deleteFromQueue] Could not remove index entries for memory ${draft.ID}: ${error}`);
            }
        }
        return true;
    }

    getCategories(): string[] {
        return Object.values(MemoryCategory);
    }

    async getAllTags(): Promise<string[]> {
        try {
            const data = await fs.readFile(config.TAGS_FILE_PATH, 'utf-8');
            const json = JSON.parse(data);
            const tags: string[] = [];
            if (json.TagGroups && Array.isArray(json.TagGroups)) {
                for (const group of json.TagGroups) {
                    if (group.Tags && Array.isArray(group.Tags)) {
                        tags.push(...group.Tags);
                    }
                }
            }
            // Deduplicate and sort
            return Array.from(new Set(tags)).sort();
        } catch (error) {
            console.error('Error reading tags file:', error);
            return [];
        }
    }

    async commitMemory(id: string): Promise<string | null> {
        const draft = await this.getDraft(id);
        if (!draft) return null;

        try {
            return await this.memorySystem.approveMemory(
                draft.ID,
                {
                    Content: draft.Content,
                    Description: draft.Description,
                    Category: draft.Category,
                    Tags: JSON.parse(draft.Tags || '[]'),
                    Tools: JSON.parse(draft.Tools || '[]'),
                    Projects: JSON.parse(draft.Projects || '[]'),
                    Created: draft.Created,
                    LastUpdated: draft.LastUpdated,
                    IngestionBatchId: draft.IngestionBatchId ?? undefined,
                    UserReviewed: draft.UserReviewed ?? undefined
                },
                draft.VectorId ?? undefined
            );
        } catch (error) {
            this.logger.error(`[commitMemory] Error committing memory ${id}: ${error instanceof Error ? error.stack : String(error)}`);
            throw error;
        }
    }
}
