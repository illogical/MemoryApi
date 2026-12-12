import { readFile } from 'node:fs/promises';
import path from 'path';
import { SeedMemoryFile } from '../models/seedMemory';
import type { MemoryRAGSystem } from './memoryRAGSystem';
import { Memory } from '../models/memory';
import { MemoryCategory } from '../models/memoryCategory';
import { MemoryStatus } from '../models/memoryStatus';
import { normalizeTags } from '../utils/normalization';
import { assertCanWriteMemory } from './memoryEnvironmentService';

export interface SeedLoadOptions {
    defaultStatus?: MemoryStatus;
}

export interface SeedLoadResult {
    loadedCount: number;
    failedCount: number;
}

export class SeedMemoryLoader {
    public async loadSeedMemoriesToMemoryObjects(jsonFilePath: string): Promise<Memory[]> {
        const absPath = path.resolve(jsonFilePath);
        const raw = await readFile(absPath, 'utf8');
        let data: SeedMemoryFile;
        try {
            data = JSON.parse(raw);
        } catch {
            throw new Error(`Invalid seed JSON at ${absPath}`);
        }
        if (!data || !Array.isArray(data.memories)) {
            throw new Error(`Missing seed memories array at ${absPath}`);
        }
        return data.memories.map(seed => ({
            Description: seed.description || '',
            Content: seed.content,
            Category: seed.category as MemoryCategory | undefined,
            Tags: normalizeTags(seed.tags || []),
            LastUpdated: new Date().toISOString(),
            Tools: seed.tools,
            Projects: seed.projects
        }));
    }

    public async loadSeedMemoriesToDatabases(
        jsonFilePath: string,
        ragSystem: Pick<MemoryRAGSystem, 'initializeCollection' | 'addMemory'>,
        { defaultStatus = MemoryStatus.Stored }: SeedLoadOptions = {},
    ): Promise<SeedLoadResult> {
        assertCanWriteMemory('SeedMemoryLoader.loadSeedMemoriesToDatabases');
        const memories = await this.loadSeedMemoriesToMemoryObjects(jsonFilePath);
        await ragSystem.initializeCollection();
        const result = { loadedCount: 0, failedCount: 0 };

        for (const [index, memory] of memories.entries()) {
            try {
                await ragSystem.addMemory({ ...memory, Status: defaultStatus });
                result.loadedCount++;
            } catch {
                result.failedCount++;
                console.error(`Could not store seed record ${index + 1}.`);
            }
        }
        return result;
    }
}
