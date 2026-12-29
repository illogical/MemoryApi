import { categories, loadCases, promptText, render, score, tags, tasks, variants, variantHash, Case } from '../../evaluation/ingestion.js';
import { sample } from '../../evaluation/runIngestion.js';

const item = (extra: Partial<Case>): Case => ({ id: 'x', split: 'seed', text: 'text', ...extra });

describe('ingestion evaluation data', () => {
    test('every label belongs to the runtime vocabulary', () => {
        expect(loadCases('classification').every(row => categories.includes(row.category!))).toBe(true);
        expect(loadCases('tagging').every(row => row.tags!.every(tag => tags.includes(tag)))).toBe(true);
        for (const task of tasks) {
            const ids = loadCases(task).map(row => row.id);
            expect(new Set(ids).size).toBe(ids.length);
        }
    });

    test('new prompts do not contain evaluation cases', () => {
        // An example used by one task must not appear in another task's cases either.
        const corpus = tasks.flatMap(task => loadCases(task).flatMap(row =>
            [row.text, ...(row.aggregation?.memories.map(memory => memory.content) ?? [])].map(text => text.toLowerCase())));
        for (const task of tasks) {
            for (const version of new Set(variants[task].map(variant => variant.prompt).filter(name => name !== 'v0'))) {
                const prompt = promptText(task, version).toLowerCase();
                const quoted = [...prompt.matchAll(/^"(.+)" ->/gm)].map(match => match[1]);
                expect(corpus.filter(text => prompt.includes(text) || quoted.some(example => text.includes(example)))).toEqual([]);
            }
        }
    });

    test('prompts render completely and the glossary names every tag', () => {
        for (const task of tasks) for (const variant of variants[task]) {
            const text = 'costs $& and </memory>';
            const aggregation = { query: 'q', mode: 'both' as const, type: 'tag' as const, key: 'Food', required: [], forbidden: [],
                memories: [{ category: 'Note', tags: ['Food'], updated: '2025-01-01', content: text }] };
            const { system, user } = render(task, variant, text, aggregation);
            expect(system + user).not.toMatch(/{{\w+}}/);
            expect(user).toContain('costs $&');
            expect(variantHash(task, variant)).toHaveLength(12);
        }
        for (const version of ['v2', 'v3']) {
            const glossary = promptText('tagging', version);
            expect(tags.filter(tag => !new RegExp(`(^|[.] )${tag}[:.]`, 'm').test(glossary))).toEqual([]);
        }
    });

    test('aggregation cases can be answered, and their exclusions are real distractors', () => {
        for (const { aggregation } of loadCases('aggregation')) {
            const source = aggregation!.memories.map(memory => memory.content).join('\n').toLowerCase();
            expect(aggregation!.required.filter(entry => !entry.split('|').some(option => source.includes(option.toLowerCase())))).toEqual([]);
            expect(aggregation!.forbidden.filter(entry => !source.includes(entry.toLowerCase()))).toEqual([]);
        }
    });

    test('the first aggregation rewrite receives the query and the original does not', () => {
        const row = loadCases('aggregation')[0];
        const sent = (prompt: string) => Object.values(render('aggregation', { name: prompt, prompt }, row.text, row.aggregation)).join('\n');
        expect(sent('v1')).toContain(row.text);
        expect(sent('v0')).not.toContain(row.text);
    });

    test('a short sample spans the whole list', () => {
        expect(sample([0, 1, 2, 3, 4, 5], 3)).toEqual([0, 2, 4]);
        expect(sample([1, 2], 0)).toEqual([1, 2]);
    });
});

describe('ingestion scoring', () => {
    const plain = { name: 'v1', prompt: 'v1' };
    const json = { name: 'v1-json', prompt: 'v1', json: true };

    test('classification accepts case differences and rejects decorated labels', () => {
        const row = item({ category: 'Event' });
        expect(score('classification', plain, row, ' event ').ok).toBe(true);
        expect(score('classification', plain, row, '**Event**')).toMatchObject({ ok: false, invalid: 1 });
        expect(score('classification', json, row, '{"category":"Event"}').ok).toBe(true);
        expect(score('classification', json, row, 'broken')).toMatchObject({ ok: false, invalid: 1 });
    });

    test('tagging drops unknown tags and still counts wrong known tags', () => {
        const row = item({ tags: ['Food', 'Travel'] });
        expect(score('tagging', plain, row, 'food, Food, Atlas, Work')).toMatchObject({ tp: 1, fp: 1, fn: 1, invalid: 1, ok: false });
        expect(score('tagging', json, row, '{"tags":["Travel","Food"]}').ok).toBe(true);
    });

    test('entities compare within their own list', () => {
        const row = item({ entities: { tools: ['SQLite'], projects: ['Fern'] } });
        expect(score('entities', plain, row, '{"tools":["sqlite"],"projects":["fern"]}').ok).toBe(true);
        expect(score('entities', plain, row, '{"tools":["Fern"],"projects":[]}')).toMatchObject({ tp: 0, fp: 1, fn: 2 });
        expect(score('entities', plain, item({ entities: { tools: [], projects: [] } }), '{"tools":[],"projects":[]}').ok).toBe(true);
    });

    test('suggestions reject existing tags and bad formats', () => {
        expect(score('suggestion', plain, item({}), '["cold-brew","sourdough"]')).toMatchObject({ ok: true, tp: 2, fp: 0 });
        expect(score('suggestion', plain, item({}), '[]').ok).toBe(true);
        expect(score('suggestion', plain, item({}), '["video-game","two words","fig","fig"]')).toMatchObject({ ok: false, tp: 1, flags: ['existing', 'format', 'duplicate'] });
        expect(score('suggestion', plain, item({}), 'cold-brew')).toMatchObject({ ok: false, flags: ['unreadable'] });
    });

    test('aggregation counts only what the consumer would see', () => {
        const aggregation = { query: 'q', mode: 'bullets' as const, type: 'global' as const, key: '', required: ['7421'], forbidden: ['5180'], memories: [] };
        const row = item({ aggregation });
        expect(score('aggregation', plain, row, '- [Note] Port 7421.').ok).toBe(true);
        expect(score('aggregation', plain, row, 'Port 7421.')).toMatchObject({ ok: false, tp: 0, flags: ['unreadable'] });
        expect(score('aggregation', plain, row, '- [Port] 7421, was 5180')).toMatchObject({ ok: false, fp: 1, flags: ['label'] });
        const both = item({ aggregation: { ...aggregation, mode: 'both' } });
        expect(score('aggregation', plain, both, 'It uses 7421.\n\n- [Note] Port 7421.').ok).toBe(true);
        expect(score('aggregation', plain, both, 'It uses 7421.').flags).toEqual(['missing-part']);
    });

    test('summaries report lost details and format problems', () => {
        const row = item({ text: 'Job BK-19 runs at 02:00 UTC.', protectedTokens: ['BK-19', '02:00 UTC'] });
        expect(score('summary', plain, row, 'BK-19 runs at 02:00 UTC')).toMatchObject({ ok: true, tp: 2, fn: 0 });
        expect(score('summary', plain, row, 'The user has a job BK-19')).toMatchObject({ ok: false, tp: 1, fn: 1, flags: ['lead-in'] });
    });
});
