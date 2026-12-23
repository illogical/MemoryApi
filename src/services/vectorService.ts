import { QdrantClient } from '@qdrant/js-client-rest';
import { LoggingService } from './loggingService';
import { Memory, MemoryWithId } from '../models/memory';
import { MemoryCategory } from '../models/memoryCategory';

export class VectorService {
    private client: QdrantClient;
    private loggingService: LoggingService;
    private readonly collectionName: string;
    private readonly VECTOR_SIZE = 768;

    constructor(qdrantUrl: string, collectionName: string, loggingService: LoggingService) {
        this.client = new QdrantClient({ url: qdrantUrl });
        this.collectionName = collectionName;
        this.loggingService = loggingService;
    }

    async initializeCollection(): Promise<void> {
        this.loggingService.trace('[VectorService.initializeCollection] Called');
        try {
            const collections = await this.client.getCollections();
            const exists = collections.collections.some(
                c => c.name === this.collectionName
            );

            if (!exists) {
                this.loggingService.log(`[VectorService.initializeCollection] Creating collection: ${this.collectionName}`);
                await this.client.createCollection(this.collectionName, {
                    vectors: {
                        size: this.VECTOR_SIZE,
                        distance: 'Cosine'
                    }
                });

                this.loggingService.log('[VectorService.initializeCollection] Creating payload index for Category');
                await this.client.createPayloadIndex(this.collectionName, {
                    field_name: 'Category',
                    field_schema: 'keyword'
                });

                this.loggingService.log('[VectorService.initializeCollection] Creating payload index for Tags');
                await this.client.createPayloadIndex(this.collectionName, {
                    field_name: 'Tags',
                    field_schema: 'keyword'
                });

                this.loggingService.log('[VectorService.initializeCollection] Creating payload index for Created');
                await this.client.createPayloadIndex(this.collectionName, {
                    field_name: 'Created',
                    field_schema: 'datetime'
                });

                this.loggingService.log('[VectorService.initializeCollection] Collection initialized successfully');
            } else {
                this.loggingService.log('[VectorService.initializeCollection] Collection already exists');
            }
        } catch (error) {
            this.loggingService.error(`[VectorService.initializeCollection] Error initializing collection: ${error}`);
            throw error;
        }
    }

    async upsertMemory(memory: Memory, embedding: number[], id: string): Promise<string> {
        this.loggingService.trace('[VectorService.upsertMemory] Called');

        await this.client.upsert(this.collectionName, {
            points: [
                {
                    id: id,
                    vector: embedding,
                    payload: {
                        Content: memory.Content,
                        Description: memory.Description,
                        Tags: memory.Tags,
                        Category: memory.Category,
                        LastUpdated: memory.LastUpdated,
                        Created: memory.Created,
                        IngestionBatchId: memory.IngestionBatchId,
                        UserReviewed: memory.UserReviewed,
                        Tools: memory.Tools,
                        Projects: memory.Projects
                    }
                }
            ]
        });

        return id;
    }

    // `allowedIds` restricts a read to those points; omit it for an unrestricted read.
    async getMemoriesByCategory(category: MemoryCategory, limit: number = 10, allowedIds?: string[]): Promise<MemoryWithId[]> {
        this.loggingService.trace(`[VectorService.getMemoriesByCategory] Called with category: ${category}, limit: ${limit}`);
        const response = await this.client.scroll(this.collectionName, {
            filter: {
                must: [
                    {
                        key: 'Category',
                        match: { value: category }
                    },
                    ...(allowedIds ? [{ has_id: allowedIds }] : [])
                ]
            },
            limit,
            with_payload: true,
            with_vector: false
        });

        return response.points.map(point => ({
            id: point.id.toString(),
            ...(point.payload as unknown as Memory)
        }));
    }

    async searchMemoriesWithEmbedding(queryEmbedding: number[], category?: MemoryCategory, limit: number = 5, allowedIds?: string[]): Promise<MemoryWithId[]> {
        this.loggingService.trace(`[VectorService.searchMemoriesWithEmbedding] Called with category: ${category}, limit: ${limit}`);
        const must = [
            ...(category ? [{ key: 'Category', match: { value: category } }] : []),
            ...(allowedIds ? [{ has_id: allowedIds }] : [])
        ];
        const filter = must.length > 0 ? { must } : undefined;

        const response = await this.client.query(this.collectionName, {
            query: queryEmbedding,
            limit,
            filter,
            with_payload: true,
            with_vector: false
        });

        return response.points.map(result => ({
            ...(result.payload as unknown as Memory),
            id: result.id.toString(),
            score: result.score
        }));
    }

    async searchByTags(tags: string[], category?: MemoryCategory, allowedIds?: string[]): Promise<MemoryWithId[]> {
        this.loggingService.trace(`[VectorService.searchByTags] Called with tags: ${JSON.stringify(tags)}, category: ${category}`);
        const mustConditions: any[] = [
            {
                key: 'Tags',
                match: { any: tags }
            }
        ];

        if (category) {
            mustConditions.push({
                key: 'Category',
                match: { value: category }
            });
        }

        if (allowedIds) {
            mustConditions.push({ has_id: allowedIds });
        }

        const response = await this.client.scroll(this.collectionName, {
            filter: { must: mustConditions },
            limit: 100,
            with_payload: true,
            with_vector: false
        });

        return response.points.map(point => ({
            id: point.id.toString(),
            ...(point.payload as unknown as Memory)
        }));
    }

    async updateMemory(id: string, updates: Partial<Memory>, embedding?: number[]): Promise<void> {
        this.loggingService.trace(`[VectorService.updateMemory] Called for ID: ${id}`);

        const points = await this.client.retrieve(this.collectionName, {
            ids: [id],
            with_payload: true,
            with_vector: true
        });

        if (points.length === 0) {
            throw new Error(`Memory with ID ${id} not found`);
        }

        const existingMemory = points[0].payload as unknown as Memory;
        const updatedMemory = {
            ...existingMemory,
            ...updates,
            LastUpdated: new Date().toISOString(),
            Created: existingMemory.Created
        };

        const vector = embedding || points[0].vector as number[];

        await this.client.upsert(this.collectionName, {
            points: [
                {
                    id,
                    vector,
                    payload: updatedMemory
                }
            ]
        });
    }

    async deleteMemory(id: string): Promise<void> {
        this.loggingService.trace(`[VectorService.deleteMemory] Called for ID: ${id}`);
        await this.client.delete(this.collectionName, {
            points: [id]
        });
    }

    async getMemoryById(id: string): Promise<MemoryWithId | null> {
        this.loggingService.trace(`[VectorService.getMemoryById] Called with ID: ${id}`);
        try {
            const points = await this.client.retrieve(this.collectionName, {
                ids: [id],
                with_payload: true,
                with_vector: false
            });
            if (!points || points.length === 0) {
                return null;
            }
            const point = points[0];
            const memory = point.payload as unknown as Memory;
            return {
                id: point.id.toString(),
                ...memory
            };
        } catch (error) {
            this.loggingService.error(`[VectorService.getMemoryById] Error: ${error}`);
            throw new Error('Failed to retrieve memory by id');
        }
    }

    async getCategoryCounts(): Promise<Record<MemoryCategory, number>> {
        this.loggingService.trace('[VectorService.getCategoryCounts] Called');
        const counts = {} as Record<MemoryCategory, number>;

        for (const category of Object.values(MemoryCategory)) {
            const response = await this.client.count(this.collectionName, {
                filter: {
                    must: [{ key: 'Category', match: { value: category } }]
                },
                exact: true
            });
            counts[category as MemoryCategory] = response.count;
        }

        return counts;
    }

    async getTagFrequency(): Promise<Record<string, number>> {
        this.loggingService.trace('[VectorService.getTagFrequency] Called');
        const frequency: Record<string, number> = {};
        let offset: string | number | null = null;

        while (true) {
            const response = await this.client.scroll(this.collectionName, {
                limit: 100,
                offset: offset ?? undefined,
                with_payload: true,
                with_vector: false
            });

            for (const point of response.points) {
                const tags = (point.payload as any)?.Tags;
                if (Array.isArray(tags)) {
                    for (const tag of tags) {
                        if (typeof tag === 'string') {
                            frequency[tag] = (frequency[tag] || 0) + 1;
                        }
                    }
                }
            }

            if (!response.next_page_offset) break;
            offset = typeof response.next_page_offset === 'string' || typeof response.next_page_offset === 'number'
                ? response.next_page_offset
                : null;
        }

        return frequency;
    }

    async deleteCollection(): Promise<void> {
        try {
            await this.client.deleteCollection(this.collectionName);
            this.loggingService.log(`Collection '${this.collectionName}' deleted successfully.`);
        } catch (error) {
            this.loggingService.error(`Error deleting collection '${this.collectionName}': ${error}`);
            throw new Error(`Failed to delete collection '${this.collectionName}'.`);
        }
    }

    async getRecordCount(): Promise<number> {
        this.loggingService.trace('[VectorService.getRecordCount] Called');
        try {
            const collectionInfo = await this.client.getCollection(this.collectionName);
            return collectionInfo.points_count ?? 0;
        } catch (error) {
            this.loggingService.error(`[VectorService.getRecordCount] Error: ${error}`);
            throw error;
        }
    }
}
