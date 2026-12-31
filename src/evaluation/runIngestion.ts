import fs from 'node:fs';
import path from 'node:path';
import { Case, loadCases, maxTokens, productionTemperature, render, schemas, Task, tasks, Variant, variantHash, variants } from './ingestion';

export type Row = {
    label: string, model: string, digest: string, task: Task, variant: string, prompt: string, id: string,
    raw: string, done: string, inputTokens: number, outputTokens: number, ms: number, loadMs: number, at: string, via?: string, temperature?: number, seed?: number
};
export type RunOptions = { run: string, server: string, host?: string, label: string, models: string[], tasks: Task[], limit: number, rounds: number, holdout?: boolean, variants?: string[], sampleSeed?: number };

export const runDir = (run: string) => path.resolve('reports/ingestion', run);
export const rowKey = (row: Pick<Row, 'model' | 'digest' | 'task' | 'variant' | 'prompt' | 'id'>) =>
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

// The same LMApi generate route, for callers that build their own prompt.
export async function generate(server: string, model: string, prompt: string, params: object) {
    return await request(lmapi + '/api/generate/server', { serverName: server, model, prompt, params }, 600000);
}

// LMApi lists model names without digests, so this one read-only lookup asks the machine's Ollama directly.
async function inventory(server: string, host?: string): Promise<{ name: string, digest: string }[]> {
    if (host) return (await request(host + '/api/tags', undefined, 10000)).models;
    // LMApi can keep a machine marked offline long after it is back, so ask it to look again.
    await request(`${lmapi}/api/servers/${encodeURIComponent(server)}/refresh`, {}, 30000);
    const servers = await request(lmapi + '/api/servers', undefined, 15000) as { config: { name: string, baseUrl: string } }[];
    const target = servers.find(item => item.config.name === server);
    if (!target) throw Error('LMApi has no server named ' + server);
    return (await request(target.config.baseUrl.replace('host.docker.internal', '127.0.0.1') + '/api/tags', undefined, 10000)).models;
}

export async function ask(server: string, model: string, task: Task, variant: Variant, item: Case, host?: string, sampleSeed?: number) {
    // A sample seed means a repeat at production temperature. Each repeat belongs in its own run.
    const temperature = sampleSeed === undefined ? 0 : productionTemperature[task], seed = sampleSeed ?? 42;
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
        options: { temperature, seed, num_ctx: 8192, num_predict: limit }
    };
    // LMApi forwards these params to the same Ollama route, so both paths send an identical request.
    const data = host
        ? await request(host + '/api/generate', { model, prompt, stream: false, ...params })
        : await request(lmapi + '/api/generate/server', { serverName: server, model, prompt, params });
    if (typeof data.response !== 'string') throw Error('Response has no text');
    const outputTokens = data.eval_count ?? 0;
    // LMApi does not return Ollama's stop reason, so reaching the limit counts as cut off.
    return { raw: data.response as string, done: outputTokens >= limit ? 'length' : 'stop', inputTokens: data.prompt_eval_count ?? 0, outputTokens,
        ms: Math.round(performance.now() - start), loadMs: Math.round((data.load_duration ?? 0) / 1e6), via: host ? 'ollama' : 'lmapi', temperature, seed };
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
            const cases = sample(loadCases(task, options.holdout), options.limit);
            for (const variant of variants[task].filter(item => !options.variants || options.variants.includes(item.name))) {
                const prompt = variantHash(task, variant);
                // Reread each time, so two machines working one model from a shared folder skip each other's cases.
                const finished = new Set(readRows(options.run).map(rowKey));
                for (const item of cases) {
                    const identity = { model, digest, task, variant: variant.name, prompt, id: item.id };
                    if (finished.has(rowKey(identity))) continue;
                    let result, message = '';
                    for (const pause of [0, 5000, 60000]) {
                        await wait(pause);
                        try { result = await ask(options.server, model, task, variant, item, options.host, options.sampleSeed); break; }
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

export function printStatus(run: string) {
    const rows = [...new Map(readRows(run).map(row => [rowKey(row), row])).values()];
    const total = tasks.reduce((sum, task) => sum + loadCases(task).length * variants[task].length, 0);
    console.log('| Host | Model | Done | Cut off | Last result |\n|---|---|---:|---:|---|');
    for (const name of new Set(rows.map(row => row.label + '|' + row.model))) {
        const subset = rows.filter(row => row.label + '|' + row.model === name);
        const last = subset.map(row => row.at).sort().at(-1)!;
        console.log(`| ${name.replace('|', ' | ')} | ${subset.length}/${total} | ${subset.filter(row => row.done === 'length').length} | ${Math.round((Date.now() - Date.parse(last)) / 60000)} min ago |`);
    }
}
