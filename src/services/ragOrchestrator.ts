import { VectorService } from './vectorService';
import { GraphService } from './graphService';
import { SqlService, sqlService } from './sqlService';
import { Memory, MemoryWithId } from '../models/memory';
import { MemoryCategory } from '../models/memoryCategory';
import { LoggingService } from './loggingService';
import { config } from './configService';
import { getCurrentEnvironment } from './memoryEnvironmentService';

export class RAGOrchestrator {
    private vectorService: VectorService;
    private graphService: GraphService;
    private sqlService: SqlService;
    private loggingService: LoggingService;

    constructor(loggingService: LoggingService) {
        this.loggingService = loggingService;
        
        // Initialize services
        this.vectorService = new VectorService(config.QDRANT_URL, config.QDRANT_COLLECTION_NAME, this.loggingService);
        this.graphService = new GraphService(config.NEO4J_URI, config.NEO4J_USER, config.NEO4J_PASSWORD, config.NEO4J_DATABASE);
        this.sqlService = sqlService;
    }

    async dispose(): Promise<void> {
        await Promise.all([
            this.sqlService.close(),
            this.graphService.close(),
        ]);
    }

    async initialize(): Promise<void> {
        this.loggingService.log('[RAGOrchestrator] Initializing services...');
        await this.sqlService.waitUntilReady();
        if (getCurrentEnvironment() === 'production' && !config.MEMORY_ALLOW_PRODUCTION_WRITES) return;
        await Promise.all([
            this.vectorService.initializeCollection(),
            this.graphService.initializeSchema()
        ]);
        this.loggingService.log('[RAGOrchestrator] Services initialized.');
    }

    async addMemory(memory: Memory, embedding: number[], id: string): Promise<string> {
        this.loggingService.trace(`[RAGOrchestrator.addMemory] Adding memory ${id} to both stores`);

        this.loggingService.debug(`[RAGOrchestrator.addMemory] Memory details: Category=${memory.Category}, Tags=${memory.Tags?.length || 0}`);
        // Parallel execution for dual-write to vector and graph stores
        await Promise.all([
            this.vectorService.upsertMemory(memory, embedding, id),
            this.graphService.upsertMemory({ id, ...memory }, embedding)
        ]);

        this.loggingService.debug(`[RAGOrchestrator.addMemory] Memory ${id} added to Vector & Graph stores successfully.`);
        return id;
    }

    async updateMemory(id: string, updates: Partial<Memory>, embedding?: number[]): Promise<void> {
        this.loggingService.trace(`[RAGOrchestrator.updateMemory] Updating memory ${id}`);

        // Fetch current memory from Vector Store (source of truth for content)
        const currentMemory = await this.vectorService.getMemoryById(id);
        if (!currentMemory) {
            throw new Error(`Memory ${id} not found`);
        }

        const updatedMemory: MemoryWithId = {
            ...currentMemory,
            ...updates,
            LastUpdated: new Date().toISOString()
        };

        await Promise.all([
            this.vectorService.updateMemory(id, updates, embedding),
            this.graphService.upsertMemory(updatedMemory, embedding) // Upsert handles update in Graph logic
        ]);
    }

    async deleteMemory(id: string): Promise<void> {
        this.loggingService.trace(`[RAGOrchestrator.deleteMemory] Deleting memory ${id}`);

        await Promise.all([
            this.vectorService.deleteMemory(id),
            this.graphService.deleteMemory(id)
        ]);
    }

    // Read/Search Methods. Every method that returns memory content for recall is limited to
    // the IDs SQLite reports as stored and not deleted (SqlService.getRecallableIds).

    async getMemoriesByCategory(category: MemoryCategory, limit: number = 10): Promise<MemoryWithId[]> {
        const { ids } = await this.sqlService.getRecallableIds();
        return ids.length === 0 ? [] : this.vectorService.getMemoriesByCategory(category, limit, ids);
    }

    async searchMemoriesWithEmbedding(queryEmbedding: number[], category?: MemoryCategory, limit: number = 5): Promise<MemoryWithId[]> {
        const { ids } = await this.sqlService.getRecallableIds();
        return ids.length === 0 ? [] : this.vectorService.searchMemoriesWithEmbedding(queryEmbedding, category, limit, ids);
    }

    async searchByTags(tags: string[], category?: MemoryCategory): Promise<MemoryWithId[]> {
        const { ids } = await this.sqlService.getRecallableIds();
        return ids.length === 0 ? [] : this.vectorService.searchByTags(tags, category, ids);
    }

    /** Unrestricted lookup for maintenance (updates). Use getRecallableMemoryById to answer a caller. */
    async getMemoryById(id: string): Promise<MemoryWithId | null> {
        return this.vectorService.getMemoryById(id);
    }

    async getRecallableMemoryById(id: string): Promise<MemoryWithId | null> {
        const { ids } = await this.sqlService.getRecallableIds();
        return ids.includes(id) ? this.vectorService.getMemoryById(id) : null;
    }

    async getCategoryCounts(): Promise<Record<MemoryCategory, number>> {
        return this.vectorService.getCategoryCounts();
    }

    async deleteCollection(): Promise<void> {
        await this.vectorService.deleteCollection();
        // Graph cleanup?
    }

    // Graph specific exposures
    async getRelatedMemories(id: string): Promise<any> {
        return this.graphService.getRelatedMemories(id);
    }

    /**
     * Performs parallel vector and graph search to retrieve both semantic and relationship-based results.
     * Useful for RAG systems that want to present diverse perspectives from both modalities.
     * 
     * @param queryEmbedding Vector embedding for semantic similarity search
     * @param category Optional category filter
     * @param limit Maximum results from each modality
     * @returns { vectorResults, graphResults } both arrays of MemoryWithId
     */
    async searchVectorAndGraphParallel(
        queryEmbedding: number[],
        category?: MemoryCategory,
        limit: number = 5
    ): Promise<{ vectorResults: MemoryWithId[], graphResults: any[] }> {
        this.loggingService.trace('[searchVectorAndGraphParallel] Called');

        const { ids, hiddenCount } = await this.sqlService.getRecallableIds();
        if (ids.length === 0) return { vectorResults: [], graphResults: [] };
        const recallable = new Set(ids);

        // Execute both searches in parallel for efficiency. The Neo4j vector index can't
        // pre-filter, so ask for enough extra hits to cover every hidden memory.
        const [vectorResults, graphResults] = await Promise.all([
            this.vectorService.searchMemoriesWithEmbedding(queryEmbedding, category, limit, ids),
            this.graphService.getMemoriesByKeywordAndSimilarity(queryEmbedding, limit + hiddenCount)
                .then(results => results.filter(memory => recallable.has(memory.id)).slice(0, limit))
                .catch(err => {
                    this.loggingService.error(`[searchVectorAndGraphParallel] Graph search failed: ${err}`);
                    return []; // Fallback to empty if graph search unavailable
                })
        ]);

        return { vectorResults, graphResults };
    }

    async getDatabaseStatus(): Promise<{ vectorCount: number, graphCount: number, sqlCount: number }> {
        const [vectorCount, graphCount, sqlCount] = await Promise.all([
            this.getVectorStatus(),
            this.getGraphStatus(),
            this.getSqlStatus()
        ]);

        return { vectorCount, graphCount, sqlCount };
    }

    async getVectorStatus(): Promise<number> {
        return this.vectorService.getRecordCount().catch(err => {
            this.loggingService.error(`[RAGOrchestrator] Failed to get vector count: ${err}`);
            return -1;
        });
    }

    async getGraphStatus(): Promise<number> {
        return this.graphService.getRelationshipCount().catch(err => {
            this.loggingService.error(`[RAGOrchestrator] Failed to get graph relationship count: ${err}`);
            return -1;
        });
    }

    async getSqlStatus(): Promise<number> {
        return this.sqlService.getMemoryCount().catch(err => {
            this.loggingService.error(`[RAGOrchestrator] Failed to get sql memory count: ${err}`);
            return -1;
        });
    }
}
