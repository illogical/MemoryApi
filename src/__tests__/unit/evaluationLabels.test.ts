import fs from 'node:fs';
import { categories, loadCases, promptText, score, tags, tasks, variants } from '../../evaluation/ingestion.js';

const load = (name: string) => JSON.parse(fs.readFileSync(`src/evaluation/datasets/${name}.v1.json`, 'utf-8'));
const holdout = load('ingestion-holdout').cases as any[];
const { memories, categoryTags } = load('acceptable-tags');

describe('evaluation label files', () => {
    test('held-back cases use the runtime vocabulary and names found in the text', () => {
        expect(new Set(holdout.map(item => item.id)).size).toBe(holdout.length);
        for (const item of holdout) {
            expect(categories).toContain(item.category);
            const labels = [...(item.tags ?? []), ...(item.acceptableTags ?? [])];
            expect(labels.filter(tag => !tags.includes(tag))).toEqual([]);
            expect(new Set(labels).size).toBe(labels.length);
            // Names such as ffmpeg may differ in case. CSS, SQL and Python are recognised from the code itself.
            const text = item.content.toLowerCase();
            const names = [...(item.tools ?? []), ...(item.projects ?? [])].filter((name: string) => !text.includes(name.toLowerCase()));
            if (item.category !== 'Snippet') expect(names).toEqual([]);
            expect((item.summary?.protectedTokens ?? []).filter((token: string) => !item.content.includes(token))).toEqual([]);
        }
        for (const category of categories) expect(holdout.filter(item => item.category === category).length).toBeGreaterThanOrEqual(10);
    });

    test('held-back cases appear in no prompt or other dataset', () => {
        const prompts = tasks.flatMap(task => [...new Set(variants[task].map(variant => variant.prompt))].map(version => promptText(task, version)));
        const others = [...prompts, ...tasks.flatMap(task => loadCases(task).map(item => item.text))].join('\n').toLowerCase();
        expect(holdout.filter(item => others.includes(item.content.toLowerCase())).map(item => item.id)).toEqual([]);
        const projects = [...new Set(holdout.flatMap(item => item.projects ?? []))] as string[];
        expect(projects.filter(name => others.includes(name.toLowerCase()))).toEqual([]);
    });

    test('held-back cases load only on request, as part of the regression split', () => {
        for (const task of tasks) expect(loadCases(task).filter(item => item.id.startsWith('hold-'))).toEqual([]);
        const held = loadCases('classification', true).filter(item => item.id.startsWith('hold-'));
        expect(held.length).toBe(holdout.length);
        expect(held.every(item => item.split === 'regression')).toBe(true);
        expect(loadCases('entities', true).some(item => item.id.startsWith('hold-') && !item.entities)).toBe(false);
    });

    test('an acceptable tag counts as neither right nor wrong', () => {
        const row = { id: 'x', split: 'seed' as const, text: 't', tags: ['Food'], acceptableTags: ['Tip'] };
        const plain = { name: 'v1', prompt: 'v1' };
        expect(score('tagging', plain, row, 'Food, Tip')).toMatchObject({ ok: true, tp: 1, fp: 0 });
        expect(score('tagging', plain, row, 'Tip, Work')).toMatchObject({ tp: 0, fp: 1, fn: 1 });
    });

    test('extra tags still match their seed memory and add something new', () => {
        const seeds = new Map(loadCases('tagging').filter(item => item.split === 'seed').map(item => [item.id, item]));
        for (const item of memories) {
            expect(seeds.get(item.id)?.text).toBe(item.content);
            expect(item.acceptableTags.filter((tag: string) => !tags.includes(tag) || seeds.get(item.id)!.tags!.includes(tag))).toEqual([]);
        }
        expect(Object.keys(categoryTags).every(name => categories.includes(name))).toBe(true);
        expect(Object.values(categoryTags).flat().every(tag => tags.includes(tag as string))).toBe(true);
    });
});
