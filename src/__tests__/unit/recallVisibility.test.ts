import { jest } from '@jest/globals';
// ESM module mocks: Jest needs unstable_mockModule; Bun's test runner provides the same through jest.mock.
const mockModule = (jest.unstable_mockModule ?? jest.mock).bind(jest) as typeof jest.unstable_mockModule;
import type { LoggingService } from '../../services/loggingService.js';
import { MemoryCategory } from '../../models/memoryCategory.js';

const vector = {
    searchMemoriesWithEmbedding: jest.fn<(...args: unknown[]) => Promise<unknown[]>>(),
    searchByTags: jest.fn<(...args: unknown[]) => Promise<unknown[]>>(),
    getMemoriesByCategory: jest.fn<(...args: unknown[]) => Promise<unknown[]>>(),
    getMemoryById: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};
const graphSearch = jest.fn<(...args: unknown[]) => Promise<unknown[]>>();
const getRecallableIds = jest.fn<() => Promise<{ ids: string[]; hiddenCount: number }>>();

mockModule('../../services/vectorService.js', () => ({ VectorService: class { constructor() { Object.assign(this, vector); } } }));
mockModule('../../services/graphService.js', () => ({
    GraphService: class { getMemoriesByKeywordAndSimilarity = graphSearch; },
}));
mockModule('../../services/sqlService.js', () => ({ sqlService: { getRecallableIds } }));

const { RAGOrchestrator } = await import('../../services/ragOrchestrator.js');

const logger = { trace: jest.fn(), debug: jest.fn(), error: jest.fn() } as unknown as LoggingService;
const orchestrator = new RAGOrchestrator(logger);

beforeEach(() => {
    [...Object.values(vector), graphSearch, getRecallableIds].forEach(mock => (mock as jest.Mock).mockReset());
    getRecallableIds.mockResolvedValue({ ids: ['stored-1', 'stored-2'], hiddenCount: 3 });
    vector.searchMemoriesWithEmbedding.mockResolvedValue([]);
    vector.searchByTags.mockResolvedValue([]);
    vector.getMemoriesByCategory.mockResolvedValue([]);
});

test('every list read is limited to the recallable IDs', async () => {
    const ids = ['stored-1', 'stored-2'];
    await orchestrator.searchMemoriesWithEmbedding([0.1], MemoryCategory.NOTE, 4);
    expect(vector.searchMemoriesWithEmbedding).toHaveBeenCalledWith([0.1], MemoryCategory.NOTE, 4, ids);
    await orchestrator.searchByTags(['software']);
    expect(vector.searchByTags).toHaveBeenCalledWith(['software'], undefined, ids);
    await orchestrator.getMemoriesByCategory(MemoryCategory.NOTE, 4);
    expect(vector.getMemoriesByCategory).toHaveBeenCalledWith(MemoryCategory.NOTE, 4, ids);
});

test('graph hits for hidden memories are dropped without shrinking the result', async () => {
    graphSearch.mockResolvedValue([{ id: 'draft-1' }, { id: 'stored-2' }, { id: 'draft-2' }, { id: 'stored-1' }]);
    const { graphResults } = await orchestrator.searchVectorAndGraphParallel([0.1], undefined, 2);
    expect(graphSearch).toHaveBeenCalledWith([0.1], 5);
    expect(graphResults).toEqual([{ id: 'stored-2' }, { id: 'stored-1' }]);
});

test('lookup by ID hides a memory that is not stored', async () => {
    vector.getMemoryById.mockResolvedValue({ id: 'stored-1' });
    await expect(orchestrator.getRecallableMemoryById('draft-1')).resolves.toBeNull();
    expect(vector.getMemoryById).not.toHaveBeenCalled();
    await expect(orchestrator.getRecallableMemoryById('stored-1')).resolves.toEqual({ id: 'stored-1' });
});

test('nothing stored means no results and no index queries', async () => {
    getRecallableIds.mockResolvedValue({ ids: [], hiddenCount: 5 });
    await expect(orchestrator.searchMemoriesWithEmbedding([0.1])).resolves.toEqual([]);
    await expect(orchestrator.searchVectorAndGraphParallel([0.1])).resolves.toEqual({ vectorResults: [], graphResults: [] });
    expect(vector.searchMemoriesWithEmbedding).not.toHaveBeenCalled();
    expect(graphSearch).not.toHaveBeenCalled();
});
