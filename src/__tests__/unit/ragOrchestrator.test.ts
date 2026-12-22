import { jest } from '@jest/globals';
// ESM module mocks: Jest needs unstable_mockModule; Bun's test runner provides the same through jest.mock.
const mockModule = (jest.unstable_mockModule ?? jest.mock).bind(jest) as typeof jest.unstable_mockModule;
import { MemoryCategory } from '../../models/memoryCategory.js';
import type { LoggingService } from '../../services/loggingService.js';

const upsertVector = jest.fn<() => Promise<void>>();
const upsertGraph = jest.fn<() => Promise<void>>();
mockModule('../../services/vectorService.js', () => ({
    VectorService: class {
        upsertMemory = upsertVector;
    },
}));
mockModule('../../services/graphService.js', () => ({
    GraphService: class {
        upsertMemory = upsertGraph;
    },
}));
mockModule('../../services/sqlService.js', () => ({ sqlService: {} }));

const { RAGOrchestrator } = await import('../../services/ragOrchestrator.js');

test('indexing and replaying a reminder update projections without delivering a task', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected outbound request'));
    try {
        const logger = { trace: jest.fn(), debug: jest.fn() } as unknown as LoggingService;
        const orchestrator = new RAGOrchestrator(logger);
        const reminder = { Content: 'Synthetic reminder', Category: MemoryCategory.REMINDER, LastUpdated: '' };
        await orchestrator.addMemory(reminder, [0.4], 'fixture-id');
        await orchestrator.addMemory(reminder, [0.4], 'fixture-id');
        expect(upsertVector).toHaveBeenCalledTimes(2);
        expect(upsertGraph).toHaveBeenCalledTimes(2);
        expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
        fetchSpy.mockRestore();
    }
});
