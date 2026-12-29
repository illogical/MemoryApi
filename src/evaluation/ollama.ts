import { createHash } from 'node:crypto';

export const digest = (input: unknown) => createHash('sha256').update(JSON.stringify(input)).digest('hex');
export const host = 'http://127.0.0.1:11434';
export const options = { temperature: 0, seed: 42, num_predict: 256 };

export async function localModel(model: string) {
    const response = await fetch(host + '/api/tags', { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw Error('Ollama inventory unavailable');
    const data = await response.json() as { models: { name: string, digest: string }[] };
    const entry = data.models.find(item => item.name === model || item.name === model + ':latest');
    if (!entry) throw Error(`Install a local model first. Missing ${model}`);
    return entry;
}

// Goes through LMApi so it shows on the dashboard. LMApi's chat route drops format and think, so this uses generate.
export async function chat(model: string, system: string, user: string, format: object) {
    // LMAPI_URL=direct skips LMApi, for when it is being changed or restarted.
    const lmapi = process.env.LMAPI_URL ?? 'http://127.0.0.1:17100';
    const direct = lmapi === 'direct';
    const response = await fetch(direct ? host + '/api/generate' : lmapi + '/api/generate/server', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000), redirect: 'error',
        body: JSON.stringify(direct
            ? { model, prompt: user, system, format, options, think: false, stream: false }
            : { serverName: 'Localhost', model, prompt: user, params: { system, format, options, think: false } })
    });
    if (!response.ok) throw Error('LMApi request failed ' + response.status);
    const data = await response.json() as { response: string, prompt_eval_count: number, eval_count: number };
    if (data.eval_count >= options.num_predict || typeof data.response !== 'string') throw Error('Incomplete response');
    return { content: data.response, tokens: data.prompt_eval_count + data.eval_count };
}

export function p95(samples: number[]) {
    return Math.round([...samples].sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1] ?? 0);
}
