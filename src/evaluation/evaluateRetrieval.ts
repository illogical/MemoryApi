import sqlite3 from 'sqlite3';
import { OllamaEmbeddingClient } from '../services/modelClients';
import { assertCanWriteMemory } from '../services/memoryEnvironmentService';
import { chat, digest, host, localModel, options, p95 } from './ollama';
import { cosine, expand, judge, rank, rerank, retrievalCases, unit, validateSelection, Evidence, Query, Hit } from './retrieval';

const prompt = 'Select only evidence that directly answers the question for the identified project. Prefer current decisions over retired ones. Return ordered candidate IDs in {"ids":[]}. Return an empty array when ambiguous or unsupported.';
const format = { type: 'object', properties: { ids: { type: 'array', items: { type: 'string' } } }, required: ['ids'] };

// Each embedding model's documented [query, document] prefixes. Off unless asked, to keep the first baseline comparable.
const prefixes: Record<string, [string, string]> = {
    'nomic-embed-text:v1.5': ['search_query: ', 'search_document: '],
    'embeddinggemma-2:270m': ['task: search result | query: ', 'title: none | text: '],
    'qwen3-embedding:0.6b': ['Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery: ', '']
};

async function lexicalSearch(records: Evidence[], queries: Query[]) {
    assertCanWriteMemory('synthetic in-memory FTS5');
    const db = new sqlite3.Database(':memory:');
    const run = (sql: string, ...params: string[]) => new Promise<void>((resolve, reject) =>
        db.run(sql, params, error => error ? reject(error) : resolve()));
    const rows = new Map<string, Row>();
    try {
        await run('CREATE VIRTUAL TABLE docs USING fts5(id UNINDEXED, content)');
        for (const record of records) await run('INSERT INTO docs VALUES (?, ?)', record.id, record.content);
        for (const query of queries) {
            const start = performance.now();
            const terms = query.text.match(/[a-z0-9]+/gi) ?? [];
            const result = await new Promise<{ id: string }[]>((resolve, reject) =>
                db.all('SELECT id FROM docs WHERE docs MATCH ? ORDER BY rank, id LIMIT 5', [terms.join(' OR ')],
                    (error, hits: { id: string }[]) => error ? reject(error) : resolve(hits)));
            rows.set(query.id, { query, ids: result.map(row => row.id), ms: performance.now() - start });
        }
        return rows;
    } finally {
        db.close();
    }
}

export function fuse(vector: Hit[], lexical: string[]) {
    const scores = new Map<string, number>();
    for (const list of [vector.map(hit => hit.id), lexical]) {
        list.forEach((id, index) => scores.set(id, (scores.get(id) ?? 0) + 1 / (61 + index)));
    }
    return [...scores.keys()].sort((a, b) => scores.get(b)! - scores.get(a)! || a.localeCompare(b));
}

type Row = { query: Query, ids: string[], ms: number, tokens?: number, error?: boolean };

function report(strategy: string, rows: Row[]) {
    console.log('\n##', strategy);
    console.log('\n|Group|Cases|Hit@1|Hit@5|MRR@5|Unwanted|Empty|Errors|p95 ms|Tokens|');
    console.log('|---|---|---|---|---|---|---|---|---|---|');
    for (const group of ['all', ...new Set(rows.map(row => row.query.kind))]) {
        const subset = rows.filter(row => group === 'all' || row.query.kind === group);
        const positive = subset.filter(row => row.query.expected.length);
        const results = positive.map(row => judge(row.query, row.ids));
        const mean = (values: number[]) => values.length ? (values.reduce((a,b) => a+b,0) / values.length).toFixed(3) : '–';
        const unwanted = subset.filter(row => judge(row.query, row.ids).unwanted).length;
        const empty = subset.filter(row => !row.error && !row.ids.length).length;
        const errors = subset.filter(row => row.error).length;
        console.log([ '', group, subset.length, mean(results.map(r => +r.first)), mean(results.map(r => +r.found)),
            mean(results.map(r => r.reciprocal)), unwanted, empty, errors, p95(subset.map(row => row.ms)),
            subset.reduce((sum, row) => sum + (row.tokens ?? 0), 0), '' ].join('|'));
    }
    const mistakes = rows.filter(({query, ids, error}) => error || (query.expected.length ? ids[0] !== query.expected[0] : ids.length));
    console.log('\nCases to review (expected → returned)\n');
    for (const { query, ids, error } of mistakes) {
        console.log('-', query.id, query.expected.join(',') || 'silence', '→', error ? 'error' : ids.join(',') || 'empty');
    }
}

export async function evaluateRetrieval(embeddings: string[], models: string[], prefix = false) {
    const { records, queries } = retrievalCases();
    console.log('# Synthetic retrieval v1\n');
    console.log('Corpus', digest([records, queries]), 'Limit 5. Cutoff 0.60. In-memory cosine and simulated relationships.');
    const lexical = await lexicalSearch(records, queries);
    report('fts5', [...lexical.values()]);
    for (const name of embeddings) {
        const model = await localModel(name);
        console.log('\nEmbedding', model.name, model.digest);
        const [queryPrefix, documentPrefix] = prefix ? prefixes[model.name] ?? ['', ''] : ['', ''];
        console.log('Prefixes', JSON.stringify([queryPrefix, documentPrefix]));
        const client = new OllamaEmbeddingClient(host);
        await client.load(model.name);
        const vectors: number[][] = [];
        for (const record of records) vectors.push(unit(await client.embed(documentPrefix + record.content)));
        const runs = new Map<string, Row[]>();
        const shortlist = new Map<string, Hit[]>();
        for (const query of queries) {
            const start = performance.now();
            const vector = unit(await client.embed(queryPrefix + query.text));
            const all = rank(records.map((record, i) => ({ ...record, score: cosine(vector, vectors[i]) })));
            const ms = performance.now() - start;
            const top = all.slice(0, 5);
            shortlist.set(query.id, top);
            const keywords = lexical.get(query.id)!.ids;
            const strategies = {
                cosine: top.map(hit => hit.id),
                threshold: top.filter(hit => hit.score >= 0.6).map(hit => hit.id),
                entities: rerank(query.text, top).map(hit => hit.id),
                relationships: rerank(query.text, expand(all, top)).map(hit => hit.id),
                fusion: fuse(top, keywords).slice(0, 5)
            };
            for (const [strategy, ids] of Object.entries(strategies)) {
                const rows = runs.get(strategy) ?? [];
                rows.push({ query, ids, ms });
                runs.set(strategy, rows);
            }
        }
        for (const [strategy, rows] of runs) report(strategy, rows);
        for (const tag of models) {
            const judgeModel = await localModel(tag);
            console.log('\nRerank', judgeModel.name, judgeModel.digest, digest([prompt, format]), JSON.stringify(options));
            const rows: Row[] = [];
            for (const query of queries) {
                const start = performance.now();
                const hits = shortlist.get(query.id)!;
                const candidates = hits.map((hit, index) => ({ ...hit, id: String(index + 1) }));
                const input = JSON.stringify({ question: query.text, candidates: candidates.map(({ id, content }) => ({ id, content })) });
                try {
                    const result = await chat(judgeModel.name, prompt, input, format);
                    const ids = validateSelection(result.content, candidates).map(id => hits[Number(id) - 1].id);
                    rows.push({ query, ids, ms: performance.now() - start, tokens: result.tokens });
                } catch {
                    rows.push({ query, ids: [], ms: performance.now() - start, error: true });
                    process.exitCode = 1;
                }
            }
            report('Reranking ' + tag, rows);
        }
    }
}
