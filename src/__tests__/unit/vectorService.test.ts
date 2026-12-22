import { jest } from '@jest/globals';
// ESM module mocks: Jest needs unstable_mockModule; Bun's test runner provides the same through jest.mock.
const mockModule = (jest.unstable_mockModule ?? jest.mock).bind(jest) as typeof jest.unstable_mockModule;
import { MemoryCategory } from '../../models/memoryCategory.js';
import type { LoggingService } from '../../services/loggingService.js';

const query = jest.fn<(collection: string, request: unknown) => Promise<{ points: unknown[] }>>();
mockModule('@qdrant/js-client-rest', () => ({
    QdrantClient: class {
        query = query;
    },
}));

const { VectorService } = await import('../../services/vectorService.js');

test('maps filtered Qdrant query points to scored memories', async () => {
    const uuid = '2aa3d3f9-a219-40ef-bef6-358789f46c72';
    query.mockResolvedValue({ points: [
        { id: 42, score: 0.95, payload: { Content: 'First fact', Category: 'Note' } },
        { id: uuid, score: 0.8, payload: { Content: 'Second fact', Category: 'Note' } },
    ] });
    const logging = { trace: jest.fn() } as unknown as LoggingService;
    const service = new VectorService('http://127.0.0.1:1', 'synthetic_collection', logging);

    await expect(service.searchMemoriesWithEmbedding([0.2], MemoryCategory.NOTE, 3)).resolves.toEqual([
        { id: '42', score: 0.95, Content: 'First fact', Category: 'Note' },
        { id: uuid, score: 0.8, Content: 'Second fact', Category: 'Note' },
    ]);
    expect(query).toHaveBeenCalledWith('synthetic_collection', {
        query: [0.2],
        limit: 3,
        filter: { must: [{ key: 'Category', match: { value: 'Note' } }] },
        with_payload: true,
        with_vector: false,
    });

    query.mockResolvedValue({ points: [] });
    await expect(service.searchMemoriesWithEmbedding([0.2])).resolves.toEqual([]);
    expect(query).toHaveBeenLastCalledWith('synthetic_collection', expect.objectContaining({
        limit: 5,
        filter: undefined,
    }));
});
