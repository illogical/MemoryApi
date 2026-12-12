import { jest } from '@jest/globals';
import { assertCanWriteMemoryForEnvironment, assertTestEnvironment } from '../../services/memoryEnvironmentService.js';
import { MemoryStatus } from '../../models/memoryStatus.js';

const guard = jest.fn<(operation: string) => void>();
const existsSync = jest.fn<(path: string) => boolean>();
const readFile = jest.fn<() => Promise<string>>();
const initialize = jest.fn<() => Promise<void>>();
const initializeCollection = jest.fn<() => Promise<void>>();
const addMemory = jest.fn<() => Promise<string>>();
const dispose = jest.fn<() => Promise<void>>();

jest.unstable_mockModule('fs', () => ({ default: { existsSync } }));
jest.unstable_mockModule('node:fs/promises', () => ({ readFile }));
jest.unstable_mockModule('../../services/memoryEnvironmentService.js', () => ({
    assertCanWriteMemory: guard,
    describeMemoryStorageTargets: () => 'synthetic targets',
    getCurrentEnvironment: () => 'test',
}));
jest.unstable_mockModule('../../services/memoryRAGSystem.js', () => ({
    MemoryRAGSystem: class {
        initialize = initialize;
        initializeCollection = initializeCollection;
        addMemory = addMemory;
        dispose = dispose;
    },
}));

const { runSeedEnvironment } = await import('../../scripts/seedEnvironment.js');

beforeAll(() => assertTestEnvironment('seedEnvironment.test'));

test('denied seed work does not read fixture files, initialize stores or insert records', async () => {
    guard.mockImplementation(operation => assertCanWriteMemoryForEnvironment(operation, 'production', false));

    await expect(runSeedEnvironment()).rejects.toThrow(/Refusing production memory write/);
    expect(existsSync).not.toHaveBeenCalled();
    expect(readFile).not.toHaveBeenCalled();
    expect(initialize).not.toHaveBeenCalled();
    expect(initializeCollection).not.toHaveBeenCalled();
    expect(addMemory).not.toHaveBeenCalled();
});

test('reports the partial seed count and returns a nonzero command status', async () => {
    existsSync.mockImplementation(path => path.endsWith('seedMemories.json'));
    readFile.mockResolvedValue(JSON.stringify({ memories: [{ content: 'Synthetic A' }, { content: 'Synthetic B' }] }));
    addMemory.mockRejectedValueOnce(new Error('fixture insertion failed')).mockResolvedValueOnce('fake-id');
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
        await expect(runSeedEnvironment()).resolves.toBe(1);
        expect(addMemory).toHaveBeenCalledTimes(2);
        expect(addMemory).toHaveBeenLastCalledWith(expect.objectContaining({ Status: MemoryStatus.Stored }));
        expect(log).toHaveBeenCalledWith('[seedEnvironment] Loaded: 1. Failed: 1.');
        expect(error).toHaveBeenCalledWith('Could not store seed record 1.');
        expect(dispose).toHaveBeenCalledTimes(1);
    } finally {
        log.mockRestore();
        error.mockRestore();
    }
});
