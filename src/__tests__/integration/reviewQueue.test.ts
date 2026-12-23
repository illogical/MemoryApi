import { jest } from '@jest/globals';
import sqlite3 from 'sqlite3';
import { SqlService } from '../../services/sqlService.js';
import { Config } from '../../services/configService.js';
import { MemoryRAGSystem } from '../../services/memoryRAGSystem.js';
import { ReviewMemoriesService } from '../../services/reviewMemoriesService.js';
import { MemoryStatus } from '../../models/memoryStatus.js';
import type { Memory } from '../../models/memory.js';
import { assertTestEnvironment } from '../../services/memoryEnvironmentService.js';

// Real SQLite (in memory) and the real approval code; only the models and the index stores are faked.
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
let sql: SqlService;
let review: ReviewMemoriesService;
const index = jest.fn<(memory: Memory, embedding: number[], id: string) => Promise<string>>();
const unindex = jest.fn<(id: string) => Promise<void>>();

beforeAll(() => assertTestEnvironment('reviewQueue.test'));

beforeEach(async () => {
    sql = new SqlService(new Config({ SQLITE_DB_PATH: ':memory:' }), new sqlite3.Database(':memory:'));
    await sql.waitUntilReady();
    index.mockReset();
    index.mockImplementation(async (_memory, _embedding, id) => id);
    unindex.mockReset();
    unindex.mockResolvedValue(undefined);

    const system = Object.create(MemoryRAGSystem.prototype);
    Object.assign(system, {
        sqlService: sql,
        orchestrator: { addMemory: index, deleteMemory: unindex },
        loggingService: { trace() {}, debug() {}, info() {}, error() {} },
        getSqlService: () => sql,
        loadInferenceModel: async () => {},
        generateEmbedding: async () => [0.1],
        summarizeClassifyAndPrepareMemory: async () => ({
            description: 'Synthetic summary', category: 'Note', tagsList: ['software'],
            tools: ['Bun'], projects: ['MemoryAPI'],
        }),
    });
    review = new ReviewMemoriesService(system as MemoryRAGSystem);
    (review as any).logger = { info() {}, debug() {}, error() {} };
});

afterEach(() => sql.close());

const add = (Content = 'Synthetic fact') => review.addToQueue({ Content, LastUpdated: '' });

test('a proposed memory is a visible draft that recall cannot return', async () => {
    const item = await add();
    expect(await review.getQueue()).toEqual([item]);
    expect(item).toMatchObject({ Tools: ['Bun'], Projects: ['MemoryAPI'] });
    expect((await sql.getMemory(Number(item.id))).Status).toBe(MemoryStatus.Draft);
    expect(await sql.getRecallableIds()).toEqual({ ids: [], hiddenCount: 0 });
});

test('approval indexes the edited text under a UUID, keeps tools and projects, then makes it recallable', async () => {
    const { id } = await add();
    await review.updateQueueItem(id, { Content: 'Edited fact', Tags: ['productivity'] });
    const externalId = await review.commitMemory(id);

    expect(externalId).toMatch(UUID);
    expect(index).toHaveBeenCalledWith(expect.objectContaining({
        Content: 'Edited fact', Tags: ['productivity'], Tools: ['Bun'], Projects: ['MemoryAPI'],
    }), [0.1], externalId);
    expect(await sql.getRecallableIds()).toEqual({ ids: [externalId], hiddenCount: 0 });
    expect(await review.getQueue()).toEqual([]);
});

test('a failed approval stays in the queue, hidden from recall, and a retry reuses its ID', async () => {
    const { id } = await add();
    index.mockRejectedValueOnce(new Error('index offline'));
    await expect(review.commitMemory(id)).rejects.toThrow('index offline');
    expect((await review.getQueue()).map(item => item.id)).toEqual([id]);
    expect(await sql.getRecallableIds()).toEqual({ ids: [], hiddenCount: 1 });

    const externalId = await review.commitMemory(id);
    expect(index.mock.calls.map(call => call[2])).toEqual([externalId, externalId]);
});

test('stored memories cannot be edited, deleted or committed through the queue', async () => {
    const { id } = await add();
    await review.commitMemory(id);
    await expect(review.updateQueueItem(id, { Content: 'Changed' })).resolves.toBeNull();
    await expect(review.deleteFromQueue(id)).resolves.toBe(false);
    await expect(review.commitMemory(id)).resolves.toBeNull();
    expect((await sql.getMemory(Number(id))).Content).toBe('Synthetic fact');
});

test('deleting an indexed draft removes its index entry and never makes it recallable', async () => {
    const { id } = await add();
    await sql.updateMemoryRelations(Number(id), 'seeded-id', 'seeded-id');
    unindex.mockRejectedValueOnce(new Error('index offline'));
    await expect(review.deleteFromQueue(id)).resolves.toBe(true);
    expect(unindex).toHaveBeenCalledWith('seeded-id');
    expect(await review.getQueue()).toEqual([]);
    expect(await sql.getRecallableIds()).toEqual({ ids: [], hiddenCount: 1 });
});
