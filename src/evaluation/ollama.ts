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

export async function chat(model: string, system: string, user: string, format: object) {
    const response = await fetch(host + '/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000), redirect: 'error',
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
            format, options, stream: false, think: false })
    });
    if (!response.ok) throw Error('Ollama chat failed ' + response.status);
    const data = await response.json() as { message: { content: string }, prompt_eval_count: number, eval_count: number, done_reason: string };
    if (data.done_reason === 'length' || typeof data.message?.content !== 'string') throw Error('Incomplete response');
    return { content: data.message.content, tokens: data.prompt_eval_count + data.eval_count };
}

export function p95(samples: number[]) {
    return Math.round([...samples].sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1] ?? 0);
}
