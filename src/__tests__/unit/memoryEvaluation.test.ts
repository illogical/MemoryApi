import { factCases, scoreFacts, skipBeforeInference, rules } from '../../evaluation/facts.js';
import { cosine, expand, judge, rank, rerank, retrievalCases, unit, validateSelection } from '../../evaluation/retrieval.js';

describe('synthetic retrieval judgments', () => {
    const { records, queries } = retrievalCases();

    test('all answer keys resolve and abstentions are explicit', () => {
        const ids = new Set(records.map(row => row.id));
        expect(ids.size).toBe(records.length);
        expect(new Set(queries.map(q => q.id)).size).toBe(110);
        expect(queries.filter(q => !q.expected.length)).toHaveLength(20);
        for (const query of queries) {
            expect(query.expected.every(id => ids.has(id))).toBe(true);
        }
    });

    test('cosine ignores scale and rejects invalid vectors', () => {
        expect(cosine(unit([0, 8]), unit([0, 1]))).toBeCloseTo(1);
        expect(() => unit([0, 0])).toThrow();
        expect(() => unit([NaN])).toThrow();
        expect(() => cosine([1], [0, 1])).toThrow();
    });

    test('distinguishes a late hit, a wrong interruption and silence', () => {
        const q = queries[0];
        expect(judge(q, ['wrong', ...q.expected]).reciprocal).toBe(0.5);
        const negative = queries.find(item => !item.expected.length)!;
        expect(judge(negative, ['wrong']).unwanted).toBe(true);
        expect(judge(negative, []).unwanted).toBe(false);
    });

    test('expansion reaches a project via a shared tool and preserves the seed scores', () => {
        const query = queries.find(item => item.kind === 'related')!;
        const [seed, sibling] = [records[0], records.find(item => item.id === query.expected[0])!];
        const all = rank([{ ...seed, score: 0.9 }, { ...sibling, score: 0.4 }]);
        const result = rerank(query.text, expand(all, all.slice(0, 1)));
        expect(result[0].id).toBe(sibling.id);
        expect(all[0].score).toBe(0.9);
        expect(() => validateSelection('{"ids":["invented"]}', all)).toThrow();
        expect(() => validateSelection(JSON.stringify({ ids: [seed.id, seed.id] }), all)).toThrow();
        expect(validateSelection('{"ids":[]}', all)).toEqual([]);
    });
});

describe('user-only draft scoring', () => {
    test('counts two independent claims once each and penalizes duplicates', () => {
        const turn = { id: 'pair', text: 'A. B.', expected: ['A', 'B'] };
        expect(scoreFacts(turn, '{"facts":["A.","a"]}')).toEqual({ hits: 1, extra: 1, misses: 1, prohibited: 0 });
        expect(() => scoreFacts(turn, '{"facts":[null]}')).toThrow();
        expect(() => scoreFacts(turn, 'invalid')).toThrow();
    });

    test('keeps exclusions and missing facts visible', () => {
        const turns = factCases();
        expect(turns).toHaveLength(100);
        expect(turns.flatMap(turn => turn.expected)).toHaveLength(50);
        expect(turns.filter(turn => skipBeforeInference(turn.text))).toHaveLength(10);
        for (const turn of turns.filter(item => item.forbidden)) {
            expect(skipBeforeInference(turn.text)).toBe(true);
            expect(scoreFacts(turn, '{"facts":["unsafe"]}').prohibited).toBe(1);
        }
        expect(scoreFacts(turns[1], rules(turns[1].text, true)).misses).toBe(1);
    });
});
