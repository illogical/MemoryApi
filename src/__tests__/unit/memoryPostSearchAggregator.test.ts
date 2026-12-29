import path from 'path';
import { MemoryPostSearchAggregator } from '../../services/memoryPostSearchAggregator.js';
import { PromptTemplateService } from '../../services/promptTemplateService.js';

describe('MemoryPostSearchAggregator', () => {
    test('every strategy asks the model for a summary', async () => {
        const systems: string[] = [];
        const model = { modelName: 'fake', respond: async (messages: { role: string, content: string }[]) => {
            systems.push(messages.find(message => message.role === 'system')!.content);
            return { content: '- [Note] A fact.' };
        } };
        const logger = { trace() {}, debug() {}, info() {}, error() {} };
        const aggregator = new MemoryPostSearchAggregator(
            () => model as any, new PromptTemplateService(path.join(process.cwd(), 'src', 'prompts')), logger as any,
            { MAX_CLUSTERS: 5, MAX_MEMORIES_PER_CLUSTER: 8, CONTENT_MAX_CHARS: 800, DEFAULT_SCORE_THRESHOLD: 0.6,
                DEFAULT_LIMIT: 25, OVERFLOW_THRESHOLD_CHARS: 15000, CONDENSATION_BATCH_SIZE: 1 }, {} as any);
        const memories = ['a', 'b'].map(id => ({ id, Category: 'Note', Tags: ['Food'], Content: id })) as any;

        await aggregator.summarizeMemoriesLinear(memories, { mode: 'bullets' });
        const [category] = await aggregator.summarizeMemoriesByCategory(memories, { mode: 'bullets' });
        const [tag] = await aggregator.summarizeMemoriesByTag(memories, { mode: 'bullets' });

        expect(systems).toHaveLength(3);
        expect(new Set(systems).size).toBe(1);
        expect(systems[0]).toContain('summarizer');
        expect(category.bullets).toEqual(['- [Note] A fact.']);
        expect(tag.bullets).toEqual(['- [Note] A fact.']);
    });
});
