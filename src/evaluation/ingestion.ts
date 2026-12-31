import fs from 'node:fs';
import path from 'node:path';
import { digest } from './ollama';
import { wrapMemoryContent } from '../services/promptTemplateService';
import { normalizeEntityNames } from '../utils/normalization';

export type Task = 'classification' | 'tagging' | 'summary' | 'entities' | 'suggestion' | 'aggregation';
export const tasks: Task[] = ['classification', 'tagging', 'summary', 'entities', 'suggestion', 'aggregation'];
export type Split = 'calibration' | 'regression' | 'seed';
export type Aggregation = {
    query: string, mode: 'narrative' | 'bullets' | 'both', type: 'global' | 'category' | 'tag', key: string,
    required: string[], forbidden: string[],
    memories: { category: string, tags: string[], updated: string, content: string }[]
};
export type Case = {
    id: string, split: Split, text: string,
    category?: string, tags?: string[], acceptableTags?: string[], entities?: { tools: string[], projects: string[] },
    protectedTokens?: string[], aggregation?: Aggregation
};
// flat sends one "SYSTEM: ... USER: ..." string to /api/generate, as OllamaModelClient does today.
export type Variant = { name: string, prompt: string, flat?: boolean, json?: boolean };

export const variants: Record<Task, Variant[]> = {
    classification: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' },
        { name: 'v1', prompt: 'v1' }, { name: 'v2', prompt: 'v2' }, { name: 'v1-json', prompt: 'v1', json: true },
        { name: 'v3', prompt: 'v3' }, { name: 'v3-json', prompt: 'v3', json: true }
    ],
    tagging: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' },
        { name: 'v1', prompt: 'v1' }, { name: 'v2', prompt: 'v2' },
        { name: 'v1-json', prompt: 'v1', json: true }, { name: 'v2-json', prompt: 'v2', json: true },
        { name: 'v3', prompt: 'v3' }, { name: 'v3-json', prompt: 'v3', json: true }
    ],
    summary: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' },
        { name: 'v1', prompt: 'v1' }, { name: 'v2', prompt: 'v2' }, { name: 'v3', prompt: 'v3' }
    ],
    entities: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' },
        { name: 'v1', prompt: 'v1' }, { name: 'v1-json', prompt: 'v1', json: true },
        { name: 'v3', prompt: 'v3' }, { name: 'v3-json', prompt: 'v3', json: true }
    ],
    suggestion: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' },
        { name: 'v1', prompt: 'v1' }, { name: 'v1-json', prompt: 'v1', json: true }
    ],
    aggregation: [
        { name: 'v0-flat', prompt: 'v0', flat: true }, { name: 'v0', prompt: 'v0' }, { name: 'v1', prompt: 'v1' }
    ]
};
// Shortlisted prompts in the flattened shape the containers send, so they are tested as production would run them.
const flattened: Record<Task, string[]> = {
    classification: ['v1', 'v3'], tagging: ['v2', 'v3'], summary: ['v2', 'v3'],
    entities: ['v3'], suggestion: ['v1'], aggregation: ['v1']
};
for (const task of tasks) variants[task].push(...flattened[task].map(prompt => ({ name: prompt + '-flat', prompt, flat: true })));

// What MemoryAPI sends today. The aggregator passes no options, so it gets the Ollama client's default.
export const productionTemperature: Record<Task, number> = { classification: 0.3, tagging: 0.3, summary: 0.3, entities: 0.1, suggestion: 0.3, aggregation: 0.7 };
export const maxTokens: Record<Task, number> = { classification: 50, tagging: 100, summary: 150, entities: 200, suggestion: 150, aggregation: 1000 };

const read = (file: string) => fs.readFileSync(path.resolve('src', file), 'utf-8').replace(/\r\n/g, '\n');
const groups = JSON.parse(read('samples/allTags.json')).TagGroups as { Description: string, Tags: string[] }[];
export const categories = JSON.parse(read('samples/allCategories.json')).Categories as string[];
export const tags = groups.flatMap(group => group.Tags);
export const promptText = (task: Task, version: string) => read(`evaluation/prompts/${task}.${version}.txt`);

// The held-back file loads only on request, so ordinary runs never ask a model about it.
export function loadCases(task: Task, holdout = false): Case[] {
    if (task === 'aggregation') {
        const cases = JSON.parse(read('evaluation/datasets/aggregation.v1.json')).cases as (Aggregation & { id: string, split: Split })[];
        return cases.map(({ id, split, ...aggregation }) => ({ id, split, text: aggregation.query, aggregation }));
    }
    const field = { classification: 'classification', tagging: 'tagging', summary: 'summarization', entities: '', suggestion: '' }[task];
    const benchmark = JSON.parse(read('evaluation/datasets/memory-benchmark-source.v1.json')).cases as any[];
    const cases: Case[] = benchmark.filter(item => item[field]).map(item => ({
        id: item.id, text: item.content,
        split: item.caseTags.includes('split:regression') ? 'regression' : 'calibration',
        category: item.classification?.expectedOutput, tags: item.tagging?.expectedLabels,
        protectedTokens: item.summarization?.protectedTokens
    }));
    const held = holdout ? loadHoldout(task) : [];
    // The seed rows have no reviewed reference summaries, so summaries use the benchmark and held-back cases only.
    if (task === 'summary') return cases.concat(held);
    const labels = JSON.parse(read('evaluation/datasets/acceptable-tags.v1.json'));
    const extra = new Map<string, string[]>(labels.memories.map((item: any) => [item.id, item.acceptableTags]));
    const seeds = JSON.parse(read('samples/seedMemories.json')).memories as any[];
    const seedCases = seeds.map((item, index) => {
        const id = 'seed-' + String(index + 1).padStart(3, '0');
        return { id, split: 'seed' as const, text: item.content, category: item.category, tags: item.tags,
            acceptableTags: [...(extra.get(id) ?? []), ...(labels.categoryTags[item.category] ?? [])],
            entities: { tools: item.tools, projects: item.projects } };
    });
    // Suggestions have no reference answers, so every third memory is enough to check their format.
    return task === 'suggestion' ? seedCases.filter((_, index) => index % 3 === 0) : cases.concat(seedCases, held);
}

function loadHoldout(task: Task): Case[] {
    const field = { classification: 'category', tagging: 'tags', summary: 'summary', entities: 'tools', suggestion: '', aggregation: '' }[task];
    const { categoryTags } = JSON.parse(read('evaluation/datasets/acceptable-tags.v1.json'));
    return (JSON.parse(read('evaluation/datasets/ingestion-holdout.v1.json')).cases as any[]).filter(item => item[field]).map(item => ({
        id: item.id, split: 'regression' as const, text: item.content, category: item.category, tags: item.tags,
        acceptableTags: [...(item.acceptableTags ?? []), ...(categoryTags[item.category] ?? [])],
        entities: item.tools && { tools: item.tools, projects: item.projects }, protectedTokens: item.summary?.protectedTokens
    }));
}

const list = (items: object) => ({ type: 'array', items, uniqueItems: true });
export const schemas: Partial<Record<Task, object>> = {
    classification: { type: 'object', required: ['category'], properties: { category: { type: 'string', enum: categories } } },
    tagging: { type: 'object', required: ['tags'], properties: { tags: { ...list({ type: 'string', enum: tags }), maxItems: 6 } } },
    entities: { type: 'object', required: ['tools', 'projects'], properties: { tools: list({ type: 'string' }), projects: list({ type: 'string' }) } },
    suggestion: { ...list({ type: 'string' }), maxItems: 5 }
};
const outputs: Partial<Record<Task, [string, string]>> = {
    classification: [`Answer with one word from this list and nothing else: ${categories.join(', ')}.`, 'Return JSON: {"category":"..."}'],
    tagging: ['Return only the tags, separated by commas, on one line.', 'Return JSON: {"tags":["..."]}']
};

// The three aggregation call sites as they were when v0 was frozen, including two system messages that contradict the task.
const aggregationSystemV0 = {
    global: 'You are a concise memory summarizer. Output only the summary.',
    category: 'You classify content into a single category. Output only the category.',
    tag: 'Output only comma-separated tags, nothing else.'
};
const bullets = 'Write one fact per line. Start each line with "- " and the memory\'s category in brackets, like this:\n- [Note] The fact.\nIf no memory helps, write only: - [Note] No retrieved memory answers this query.';
const narrative = 'Write one paragraph of plain sentences, with no heading or list. If no memory helps, write only: No retrieved memory answers this query.';
const formats = {
    bullets: bullets + '\nWrite nothing before or after the list.',
    narrative: narrative + '\nWrite nothing else.',
    both: `First part: ${narrative}\n\nThen a blank line.\n\nSecond part: ${bullets}\n\nWrite both parts and nothing else.`
};
const emptyAggregation: Aggregation = { query: '', mode: 'both', type: 'category', key: '', required: [], forbidden: [], memories: [] };

function renderAggregation(prompt: string, version: string, input: Aggregation) {
    // Same block that MemoryPostSearchAggregator sends for each memory.
    const memories = input.memories.map((memory, index) => `ID: ${index + 1}\nCategory: ${memory.category}\nTags: ${memory.tags.join(', ')}\nLastUpdated: ${memory.updated}\nDescription: ${memory.content}\nContent: ${memory.content}\n---`).join('\n');
    if (version === 'v0') {
        // Production never passes the query to this prompt.
        const values: Record<string, string> = { memories, mode: input.mode, cluster_type: input.type, cluster_key: input.key };
        return { system: aggregationSystemV0[input.type], user: prompt.replace(/{{(\w+)}}/g, (_, key) => values[key]) };
    }
    const group = input.type === 'global' ? 'all results' : `${input.type} ${input.key}`;
    return {
        system: prompt.replace('{{output}}', () => formats[input.mode]),
        user: `Query: ${input.query}\nGrouped by: ${group}\n\n<memories>\n${memories.replace(/<\/memories\s*>/gi, '&lt;/memories&gt;')}\n</memories>`
    };
}

export function render(task: Task, variant: Variant, text: string, aggregation = emptyAggregation): { system: string, user: string } {
    let system = promptText(task, variant.prompt);
    if (task === 'aggregation') return renderAggregation(system, variant.prompt, aggregation);
    if (task === 'suggestion' && variant.prompt === 'v0') {
        // The template says {tags}, which production never fills in, so the model saw that placeholder.
        return { system: 'You are a tag suggestion assistant. Output only a JSON array of strings.', user: system.replace('{content}', () => text) };
    }
    if (task === 'entities' && variant.prompt === 'v0') {
        // Production sends the whole template as the user message for this task.
        return { system: 'You are an entity extractor. Output only valid JSON.', user: system.replace('{{content}}', () => text) };
    }
    const values: Record<string, string> = {
        categories: categories.map(name => '- ' + name).join('\n'),
        tags: groups.map(group => group.Tags.join(', ')).join('\n'),
        groups: groups.map(group => `${group.Description}\n${group.Tags.join(', ')}`).join('\n\n'),
        existing: tags.join(', '),
        output: outputs[task]?.[variant.json ? 1 : 0] ?? ''
    };
    system = system.replace(/{{(\w+)}}/g, (_, key) => {
        if (!(key in values)) throw Error('Unknown placeholder ' + key);
        return values[key];
    });
    return { system, user: wrapMemoryContent(text) };
}

export const variantHash = (task: Task, variant: Variant) =>
    digest([render(task, variant, ''), variant, variant.json ? schemas[task] : null]).slice(0, 12);

export type Score = { ok: boolean, tp: number, fp: number, fn: number, invalid: number, predicted: string[], ratio?: number, flags?: string[] };

function compare(expected: string[], predicted: string[], invalid: number): Score {
    const want = new Set(expected.map(item => item.toLowerCase()));
    const got = new Set(predicted.map(item => item.toLowerCase()));
    const tp = [...got].filter(item => want.has(item)).length;
    return { ok: tp === want.size && tp === got.size, tp, fp: got.size - tp, fn: want.size - tp, invalid, predicted };
}

function scoreSuggestion(text: string): Score {
    let answer: unknown;
    try { answer = JSON.parse(text.match(/\[.*\]/s)?.[0] ?? ''); } catch { /* reported as unreadable */ }
    if (!Array.isArray(answer)) return { ok: false, tp: 0, fp: 0, fn: 0, invalid: 1, predicted: [], flags: ['unreadable'] };
    const plain = (tag: string) => tag.toLowerCase().replace(/[\s-]+/g, ' ').trim();
    const existing = new Set(tags.map(plain));
    const flags: string[] = [];
    const good = answer.map(tag => typeof tag === 'string' ? tag.trim().toLowerCase() : '').filter((tag, index, all) => {
        const flag = !/^[a-z0-9][a-z0-9.+#-]*$/.test(tag) ? 'format' : existing.has(plain(tag)) ? 'existing' : all.indexOf(tag) !== index ? 'duplicate' : '';
        if (flag) flags.push(flag);
        return !flag;
    });
    const bad = flags.length;
    if (answer.length > 7) flags.push('too-many');
    return { ok: !flags.length, tp: good.length, fp: bad, fn: 0, invalid: bad, predicted: good, flags };
}

// Facts count only where the consumer would see them: production drops every line of a bullet answer that lacks "- ".
function scoreAggregation(text: string, input: Aggregation): Score {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const list = lines.filter(line => line.startsWith('- '));
    const other = lines.filter(line => !line.startsWith('- '));
    const flags = [
        !text && 'empty',
        input.mode === 'bullets' && !list.length && 'unreadable',
        input.mode === 'bullets' && list.length > 0 && other.length > 0 && 'extra-text',
        input.mode === 'narrative' && lines.length > 1 && 'not-one-paragraph',
        input.mode === 'both' && (!list.length || other.length !== 1) && 'missing-part',
        list.some(line => !categories.some(name => line.startsWith(`- [${name}] `))) && 'label'
    ].filter((flag): flag is string => Boolean(flag));
    const seen = (input.mode === 'bullets' ? list.join('\n') : text).toLowerCase();
    const kept = input.required.filter(entry => entry.split('|').some(option => seen.includes(option.toLowerCase()))).length;
    const unwanted = input.forbidden.filter(entry => seen.includes(entry.toLowerCase()));
    return { ok: kept === input.required.length && !unwanted.length && !flags.length, tp: kept, fp: unwanted.length,
        fn: input.required.length - kept, invalid: flags.length ? 1 : 0, predicted: unwanted, flags };
}

// Scores what MemoryAPI would store from this first response, and counts what its validation would reject.
export function score(task: Task, variant: Variant, item: Case, raw: string): Score {
    const text = raw.trim();
    if (task === 'suggestion') return scoreSuggestion(text);
    if (task === 'aggregation') return scoreAggregation(text, item.aggregation!);
    const parsed = (): any => { try { return JSON.parse(text.match(/\{.*\}/s)?.[0] ?? ''); } catch { return undefined; } };
    if (task === 'classification') {
        const label = variant.json ? String(parsed()?.category ?? '') : text;
        const match = categories.find(name => name.toLowerCase() === label.toLowerCase());
        return compare([item.category!], match ? [match] : [], match ? 0 : 1);
    }
    if (task === 'tagging') {
        const labels: string[] = variant.json ? (parsed()?.tags ?? []) : text.split(',').map(tag => tag.trim()).filter(Boolean);
        const known = labels.flatMap(label => tags.find(tag => tag.toLowerCase() === String(label).toLowerCase()) ?? []);
        // An acceptable tag counts as neither right nor wrong.
        const counted = known.filter(tag => item.tags!.includes(tag) || !item.acceptableTags?.includes(tag));
        return compare(item.tags!, [...new Set(counted)], labels.length - known.length);
    }
    if (task === 'entities') {
        const value = parsed();
        const names = (key: 'tools' | 'projects') => normalizeEntityNames((Array.isArray(value?.[key]) ? value[key] : [])
            .filter((name: unknown) => typeof name === 'string')).map(name => key + ':' + name);
        const expected = (['tools', 'projects'] as const).flatMap(key => normalizeEntityNames(item.entities![key]).map(name => key + ':' + name));
        return compare(expected, [...names('tools'), ...names('projects')], value ? 0 : 1);
    }
    const protectedTokens = item.protectedTokens ?? [];
    const kept = protectedTokens.filter(token => text.toLowerCase().includes(token.toLowerCase())).length;
    const flags = [
        !text && 'empty', text.includes('\n') && 'multiline',
        /^(the user|this memory|the memory|the text|summary:|here is|here's)/i.test(text) && 'lead-in',
        item.text.length > 120 && text.length >= item.text.length && 'not-shorter'
    ].filter((flag): flag is string => Boolean(flag));
    return { ok: kept === protectedTokens.length && !flags.length, tp: kept, fp: 0, fn: protectedTokens.length - kept,
        invalid: flags.length ? 1 : 0, predicted: [], ratio: text.length / item.text.length, flags };
}
