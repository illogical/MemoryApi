import {
    assertCanWriteMemory,
    describeMemoryStorageTargets,
    getCurrentEnvironment
} from '../services/memoryEnvironmentService';
import { SeedMemoryLoader } from '../services/seedMemoryLoader';
import { MemoryStatus } from '../models/memoryStatus';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'node:url';

const SEED_FILE   = path.join(process.cwd(), 'src', 'samples', 'seedMemories.json');
const SAMPLE_FILE = path.join(process.cwd(), 'src', 'samples', 'sampleMemories.json');

/**
 * Seeds the current environment's storage targets.
 *
 * Fixture policy:
 *   production  → seedMemories.json only, inserted as 'stored'. Requires MEMORY_ALLOW_PRODUCTION_WRITES=true.
 *   development → seedMemories.json (stored) + sampleMemories.json (draft)
 *   test        → seedMemories.json (stored) + sampleMemories.json (draft)
 */
export async function runSeedEnvironment(): Promise<number> {
    assertCanWriteMemory('seedEnvironment');
    const env = getCurrentEnvironment();
    console.log(`[seedEnvironment] env=${env}`);
    console.log(`[seedEnvironment] Storage targets: ${describeMemoryStorageTargets()}`);

    if (env === 'production') {
        console.log('[seedEnvironment] Production seed: loading seedMemories.json only (status=stored).');
    }

    if (!fs.existsSync(SEED_FILE)) {
        throw new Error(`Seed file not found: ${SEED_FILE}`);
    }
    const sources = [{ file: SEED_FILE, status: MemoryStatus.Stored }];
    if (env !== 'production' && fs.existsSync(SAMPLE_FILE)) {
        sources.push({ file: SAMPLE_FILE, status: MemoryStatus.Draft });
    }

    const { MemoryRAGSystem } = await import('../services/memoryRAGSystem.js');
    const ragSystem = new MemoryRAGSystem();
    const loader = new SeedMemoryLoader();
    let loadedCount = 0;
    let failedCount = 0;
    try {
        await ragSystem.initialize();
        for (const { file, status } of sources) {
            const result = await loader.loadSeedMemoriesToDatabases(file, ragSystem, { defaultStatus: status });
            loadedCount += result.loadedCount;
            failedCount += result.failedCount;
        }
    } finally {
        await ragSystem.dispose();
    }

    console.log(`[seedEnvironment] Loaded: ${loadedCount}. Failed: ${failedCount}.`);
    return failedCount > 0 ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    runSeedEnvironment().then(code => {
        process.exitCode = code;
    }).catch(error => {
        console.error('[seedEnvironment] Error:', error);
        process.exitCode = 1;
    });
}
