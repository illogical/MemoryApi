import fs from 'node:fs';
import path from 'node:path';
import { Case, categories, loadCases, maxTokens, render, schemas, score, Task, tasks, Variant, variantHash, variants } from './ingestion';

export type Row = {
    label: string, model: string, digest: string, task: Task, variant: string, prompt: string, id: string,
    raw: string, done: string, inputTokens: number, outputTokens: number, ms: number, loadMs: number, at: string, via?: string
};
export type RunOptions = { run: string, server: string, host?: string, label: string, models: string[], tasks: Task[], limit: number, rounds: number };

export const runDir = (run: string) => path.resolve('reports/ingestion', run);
const key = (row: Pick<Row, 'model' | 'digest' | 'task' | 'variant' | 'prompt' | 'id'>) =>
    [row.model, row.digest, row.task, row.variant, row.prompt, row.id].join('|');
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Evenly spaced, so a short run still covers every split and category.
export function sample<T>(items: T[], limit: number): T[] {
    if (!limit || limit >= items.length) return items;
    return Array.from({ length: limit }, (_, i) => items[Math.floor(i * items.length / limit)]);
}

export function readRows(run: string): Row[] {
    const dir = runDir(run);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter(file => file.endsWith('.jsonl')).flatMap(file =>
        fs.readFileSync(path.join(dir, file), 'utf-8').split('\n').flatMap(line => {
            // A run killed mid-write can leave one partial last line. That case simply runs again.
            try { return line ? [JSON.parse(line) as Row] : []; } catch { return []; }
        }));
}

// Requests go through LMApi so they show on its dashboard. A host bypasses it and calls that Ollama directly.
const lmapi = process.env.LMAPI_URL ?? 'http://127.0.0.1:17100';

async function request(url: string, body?: object, timeout = 180000) {
    const response = await fetch(url, {
        redirect: 'error', signal: AbortSignal.timeout(timeout),
        ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    });
    if (!response.ok) throw Error(`HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    return await response.json() as any;
}

// LMApi lists model names without digests, so this one read-only lookup asks the machine's Ollama directly.
async function inventory(server: string, host?: string): Promise<{ name: string, digest: string }[]> {
    if (host) return (await request(host + '/api/tags', undefined, 10000)).models;
    await request(`${lmapi}/api/servers/${encodeURIComponent(server)}/models`, undefined, 15000); // also refreshes LMApi's list
    const servers = await request(lmapi + '/api/servers', undefined, 15000) as { config: { name: string, baseUrl: string } }[];
    const target = servers.find(item => item.config.name === server);
    if (!target) throw Error('LMApi has no server named ' + server);
    return (await request(target.config.baseUrl.replace('host.docker.internal', '127.0.0.1') + '/api/tags', undefined, 10000)).models;
}

export async function ask(server: string, model: string, task: Task, variant: Variant, item: Case, host?: string) {
    const { system, user } = render(task, variant, item.text, item.aggregation);
    // These reason even when asked not to, and those tokens count against the limit, so they get room to finish.
    const reasons = /^(gpt-oss|lfm3):/.test(model);
    const limit = maxTokens[task] + (reasons ? 600 : 0);
    const start = performance.now();
    // LMApi's chat route drops think and format, so this uses its generate route with a separate system prompt.
    const prompt = variant.flat ? `SYSTEM: ${system}\n\nUSER: ${user}` : user;
    const params = {
        ...(!variant.flat && { system }), ...(variant.json && { format: schemas[task] }),
        think: model.startsWith('gpt-oss') ? 'low' : false, keep_alive: '10m',
        options: { temperature: 0, seed: 42, num_ctx: 8192, num_predict: limit }
    };
    // LMApi forwards these params to the same Ollama route, so both paths send an identical request.
    const data = host
        ? await request(host + '/api/generate', { model, prompt, stream: false, ...params })
        : await request(lmapi + '/api/generate/server', { serverName: server, model, prompt, params });
    if (typeof data.response !== 'string') throw Error('Response has no text');
    const outputTokens = data.eval_count ?? 0;
    // LMApi does not return Ollama's stop reason, so reaching the limit counts as cut off.
    return { raw: data.response as string, done: outputTokens >= limit ? 'length' : 'stop', inputTokens: data.prompt_eval_count ?? 0, outputTokens,
        ms: Math.round(performance.now() - start), loadMs: Math.round((data.load_duration ?? 0) / 1e6), via: host ? 'ollama' : 'lmapi' };
}

// Finished cases are skipped, so another round only fills gaps left by a sleeping host or an unfinished download.
export async function runIngestion(options: RunOptions) {
    for (let round = 1; ; round++) {
        const problems = await runRound(options);
        if (!problems) return;
        if (round >= options.rounds) { process.exitCode = 1; return; }
        console.log(new Date().toISOString(), `Round ${round} of ${options.rounds} left gaps. Trying again in 15 minutes.`);
        await wait(15 * 60000);
    }
}

async function runRound(options: RunOptions) {
    const dir = runDir(options.run);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, options.label + '.jsonl');
    // Start on a fresh line in case an earlier run was killed mid-write.
    if (fs.existsSync(file) && fs.statSync(file).size) fs.appendFileSync(file, '\n');
    const log = (...parts: unknown[]) => console.log(new Date().toISOString(), ...parts);
    const problems: string[] = [];

    for (const model of options.models) {
        const installed = await inventory(options.server, options.host).catch((error: Error) => { log('INVENTORY', error.message); return undefined; });
        const entry = installed?.find(candidate => candidate.name === model);
        if (!entry) {
            problems.push(`${model}: ${installed ? 'not installed' : 'machine or LMApi unreachable'}`);
            log('SKIP', problems.at(-1));
            continue;
        }
        const digest = entry.digest.slice(0, 12);
        let failedInARow = 0;
        model: for (const task of options.tasks) {
            const cases = sample(loadCases(task), options.limit);
            for (const variant of variants[task]) {
                const prompt = variantHash(task, variant);
                // Reread each time, so two machines working one model from a shared folder skip each other's cases.
                const finished = new Set(readRows(options.run).map(key));
                for (const item of cases) {
                    const identity = { model, digest, task, variant: variant.name, prompt, id: item.id };
                    if (finished.has(key(identity))) continue;
                    let result, message = '';
                    for (const pause of [0, 5000, 60000]) {
                        await wait(pause);
                        try { result = await ask(options.server, model, task, variant, item, options.host); break; }
                        catch (error) { message = (error as Error).message; }
                    }
                    if (!result) {
                        problems.push(`${model} ${task} ${variant.name} ${item.id}: ${message}`);
                        log('FAILED', problems.at(-1));
                        if (++failedInARow < 3) continue;
                        log('STOPPING MODEL', model, 'after three failed cases in a row');
                        break model;
                    }
                    failedInARow = 0;
                    const row: Row = { label: options.label, ...identity, ...result, at: new Date().toISOString() };
                    fs.appendFileSync(file, JSON.stringify(row) + '\n');
                }
                log('done', model, task, variant.name);
            }
        }
    }
    log('FINISHED', options.label, 'problems:', problems.length);
    return problems.length;
}

const percent = (value: number) => Number.isFinite(value) ? (value * 100).toFixed(1) : '–';
const middle = (values: number[], at: number) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * at) - 1] ?? 0;

export function printStatus(run: string) {
    const rows = [...new Map(readRows(run).map(row => [key(row), row])).values()];
    const total = tasks.reduce((sum, task) => sum + loadCases(task).length * variants[task].length, 0);
    console.log('| Host | Model | Done | Cut off | Last result |\n|---|---|---:|---:|---|');
    for (const name of new Set(rows.map(row => row.label + '|' + row.model))) {
        const subset = rows.filter(row => row.label + '|' + row.model === name);
        const last = subset.map(row => row.at).sort().at(-1)!;
        console.log(`| ${name.replace('|', ' | ')} | ${subset.length}/${total} | ${subset.filter(row => row.done === 'length').length} | ${Math.round((Date.now() - Date.parse(last)) / 60000)} min ago |`);
    }
}

export function printReport(run: string, only: Task[], showRegression: boolean, details: boolean) {
    const rows = [...new Map(readRows(run).map(row => [key(row), row])).values()];
    console.log(`# Ingestion evaluation ${run}\n`);
    if (!showRegression) console.log('The regression split is held back. Use --regression only to confirm a final choice.\n');
    for (const task of only) {
        const cases = new Map(loadCases(task).filter(item => showRegression || item.split !== 'regression').map(item => [item.id, item]));
        console.log(`\n## ${task}\n`);
        console.log(task === 'suggestion'
            ? '| Model | Prompt | Cases | Clean answers % | Usable tags | Rejected tags | Tags per memory | Cut off | p50 ms |\n|---|---|---:|---:|---:|---:|---:|---:|---:|'
            : task === 'aggregation'
            ? '| Model | Prompt | Cases | Fully correct % | Needed facts kept % | Unwanted facts | Format problems | Cut off | p50 ms |\n|---|---|---:|---:|---:|---:|---:|---:|---:|'
            : task === 'summary'
            ? '| Model | Prompt | Cases | Exact details kept % | Format problems | Length ratio | Cut off | p50 ms |\n|---|---|---:|---:|---:|---:|---:|---:|'
            : '| Model | Prompt | Cases | F1 % | Precision % | Recall % | Benchmark correct % | Seed correct % | Rejected | vs v0 better/worse | p50 ms |\n|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
        const relevant = rows.filter(row => row.task === task && cases.has(row.id));
        for (const name of new Set(relevant.map(row => row.model + '@' + row.digest))) {
            const scored = new Map(variants[task].map(variant => {
                const hash = variantHash(task, variant);
                return [variant.name, relevant.filter(row => row.model + '@' + row.digest === name && row.variant === variant.name && row.prompt === hash)
                    .map(row => ({ row, item: cases.get(row.id)!, result: score(task, variant, cases.get(row.id)!, row.raw) }))] as const;
            }));
            for (const [variant, results] of scored) {
                if (!results.length) continue;
                const sum = (pick: (entry: typeof results[number]) => number) => results.reduce((n, entry) => n + pick(entry), 0);
                const tp = sum(e => e.result.tp), fp = sum(e => e.result.fp), fn = sum(e => e.result.fn);
                const cut = results.filter(e => e.row.done === 'length').length;
                // Tiny-Tower timings where it has any, so a column never mixes two machines.
                const local = results.filter(e => e.row.label === 'tiny-tower');
                const speed = middle((local.length ? local : results).map(e => e.row.ms - e.row.loadMs), 0.5);
                const label = `| ${name.split('@')[0]} | ${variant} | ${results.length} |`;
                if (task === 'suggestion' || task === 'aggregation') {
                    const clean = percent(results.filter(e => e.result.ok).length / results.length);
                    console.log(task === 'suggestion'
                        ? `${label} ${clean} | ${tp} | ${fp} | ${(tp / results.length).toFixed(1)} | ${cut} | ${speed} |`
                        : `${label} ${clean} | ${percent(tp / (tp + fn))} | ${fp} | ${sum(e => e.result.invalid)} | ${cut} | ${speed} |`);
                    if (!details) continue;
                    // Suggestions need a person to judge usefulness, so list them. Aggregation lists what went wrong.
                    const notes = results.flatMap(e => task === 'suggestion' ? [`${e.item.id}: ${e.result.predicted.join(', ') || 'none'}`]
                        : e.result.ok ? [] : [`${e.item.id}: ${[...e.result.flags!, ...e.result.predicted.map(fact => '+' + fact), e.result.fn && e.result.fn + ' missing'].filter(Boolean).join(' ')}`]);
                    console.log(`<!-- ${name} ${variant}: ${notes.join('; ')} -->`);
                    continue;
                }
                if (task === 'summary') {
                    console.log(`${label} ${percent(tp / (tp + fn))} | ${sum(e => e.result.invalid)} | ${(sum(e => e.result.ratio!) / results.length).toFixed(2)} | ${cut} | ${speed} |`);
                    continue;
                }
                const correct = (seed: boolean) => {
                    const subset = results.filter(e => (e.item.split === 'seed') === seed);
                    return percent(subset.filter(e => e.result.ok).length / subset.length);
                };
                // Classification reports macro-F1, so a model cannot win by favouring one category.
                // Tagging averages each case, so one answer listing every tag cannot swamp the rest.
                const f1 = task === 'entities' ? 2 * tp / (2 * tp + fp + fn) : task === 'tagging' ? sum(e =>
                    2 * e.result.tp / (2 * e.result.tp + e.result.fp + e.result.fn || 1)) / results.length : categories.reduce((total, category) => {
                    const hit = results.filter(e => e.item.category === category && e.result.ok).length;
                    const said = results.filter(e => e.result.predicted[0] === category).length;
                    const real = results.filter(e => e.item.category === category).length;
                    return total + (said + real ? 2 * hit / (said + real) : 0);
                }, 0) / categories.length;
                const base = new Map((scored.get('v0') ?? []).map(e => [e.row.id, e.result]));
                const quality = (result: { tp: number, fp: number, fn: number }) => 2 * result.tp / (2 * result.tp + result.fp + result.fn || 1) + (result.fp + result.fn ? 0 : 1);
                const change = results.filter(e => base.has(e.row.id)).map(e => Math.sign(quality(e.result) - quality(base.get(e.row.id)!)));
                console.log(`${label} ${percent(f1)} | ${percent(tp / (tp + fp))} | ${percent(tp / (tp + fn))} | ${correct(false)} | ${correct(true)} | ${sum(e => e.result.invalid)} | ${variant === 'v0' ? '–' : change.filter(n => n > 0).length + '/' + change.filter(n => n < 0).length} | ${speed} |`);
                if (!details) continue;
                const mistakes = new Map<string, number>();
                for (const { item, result } of results.filter(e => !e.result.ok)) {
                    const wrong = task === 'classification' ? [`${item.category}→${result.predicted[0] ?? 'rejected'}`]
                        : task === 'tagging' ? [...result.predicted.filter(tag => !item.tags!.includes(tag)).map(tag => '+' + tag),
                            ...item.tags!.filter(tag => !result.predicted.includes(tag)).map(tag => '-' + tag)] : [item.id];
                    for (const mistake of wrong) mistakes.set(mistake, (mistakes.get(mistake) ?? 0) + 1);
                }
                console.log(`<!-- ${name} ${variant}: ${[...mistakes].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([text, n]) => text + ' ' + n).join(', ')} -->`);
            }
        }
    }
}
