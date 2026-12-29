import { Case, Score, score, variantHash, variants } from '../../evaluation/ingestion.js';
import { categoryF1, Entry, entityKind, finished, labelCounts, range, signTest, versus } from '../../evaluation/ingestionReport.js';
import { Row } from '../../evaluation/runIngestion.js';

const entry = (id: string, item: Partial<Case>, result: Partial<Score>): Entry => ({
    row: { id } as Row, item: { id, split: 'seed', text: 't', ...item }, result: { ok: false, tp: 0, fp: 0, fn: 0, invalid: 0, predicted: [], ...result }
});
const hit = (id: string) => entry(id, { category: 'Note' }, { ok: true, tp: 1, predicted: ['Note'] });
const miss = (id: string) => entry(id, { category: 'Note' }, { fp: 1, fn: 1, predicted: ['Idea'] });
const ids = Array.from({ length: 20 }, (_, i) => 'c' + i);

describe('report statistics', () => {
    test('the sign test matches known values', () => {
        expect(signTest(0, 0)).toBe(1);
        expect(signTest(5, 5)).toBe(1);
        expect(signTest(8, 1)).toBeCloseTo(0.0391, 4);
        expect(signTest(1, 8)).toBeCloseTo(0.0391, 4);
    });

    test('only a lopsided change is called better or worse', () => {
        const all = ids.map(hit), none = ids.map(miss);
        expect(versus('classification', all, none)).toBe('20/0 better');
        expect(versus('classification', none, all)).toBe('0/20 worse');
        expect(versus('classification', [hit('c0'), ...none.slice(1)], none)).toBe('1/0 unclear');
        expect(versus('classification', all, undefined)).toBe('–');
    });

    test('a range is repeatable, contains the score and collapses when every case agrees', () => {
        const mixed = ids.map((id, i) => i % 2 ? hit(id) : miss(id));
        const correct = (entries: Entry[]) => entries.filter(e => e.result.ok).length / entries.length;
        const [low, high] = range(mixed, correct);
        expect(range(mixed, correct)).toEqual([low, high]);
        expect(low).toBeLessThan(0.5);
        expect(high).toBeGreaterThan(0.5);
        expect(range(ids.map(hit), correct)).toEqual([1, 1]);
    });

    test('category F1 averages the eight categories', () => {
        expect(categoryF1(ids.map(hit))).toBeCloseTo(1 / 8);
        expect(categoryF1(ids.map(miss))).toBe(0);
    });

    test('entity kinds are scored apart', () => {
        const entities = { tools: ['Git'], projects: ['Fern'] };
        const entries = [entry('a', { entities }, { predicted: ['tools:Git', 'tools:Fern'] })];
        expect(entityKind(entries, 'tools')).toBeCloseTo(2 / 3);
        expect(entityKind(entries, 'projects')).toBe(0);
    });
});

describe('finished conditions', () => {
    const row = (variant: string, id: string, raw: string) => ({ model: 'm', digest: 'd', task: 'tagging', variant, id, raw, label: 'x',
        prompt: variantHash('tagging', variants.tagging.find(v => v.name === variant)!) }) as Row;

    test('a half-finished prompt is listed but not scored, and held-back cases stay hidden', () => {
        const rows = [row('v0', 'seed-001', 'Software'), row('v0', 'seed-002', 'Work'), row('v1', 'seed-001', 'Avoid')];
        const { conditions, partial, size } = finished(rows, 'tagging', false);
        expect(size).toBe(2);
        expect([...conditions.get('m@d')!.keys()]).toEqual(['v0']);
        expect(partial).toEqual(['m v1 (1 of 2)']);
        expect(finished(rows, 'tagging', false, ['other']).conditions.size).toBe(0);
    });

    test('label counts separate found tags from wrong ones', () => {
        // seed-001 expects Software and Avoid.
        const { conditions } = finished([row('v0', 'seed-001', 'Software, Work')], 'tagging', false);
        const { labels, models } = labelCounts('tagging', conditions);
        const find = (label: string) => labels.find(item => item.label === label)!;
        expect(models).toEqual(['m']);
        expect(find('Software')).toMatchObject({ cases: 1, prompts: [{ found: 1, wrong: 0 }] });
        expect(find('Avoid').prompts[0].found).toBe(0);
        expect(find('Work').prompts[0].wrong).toBe(1);
    });

    test('answers from an older wording are ignored', () => {
        const old = { ...row('v0', 'seed-001', 'Software'), prompt: 'outdated' };
        expect(finished([old], 'tagging', false).conditions.size).toBe(0);
        expect(score('tagging', { name: 'v0', prompt: 'v0' }, { id: 'x', split: 'seed', text: '', tags: ['Software'] }, 'Software').ok).toBe(true);
    });
});
