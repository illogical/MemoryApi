import { prompts, schema, rules, factCases, scoreFacts, skipBeforeInference } from './facts';
import { chat, digest, localModel, options, p95 } from './ollama';

export async function evaluateFacts(models: string[], version: keyof typeof prompts, filter: boolean) {
    const instructions = prompts[version];
    const cases = factCases();
    const total = cases.reduce((sum, turn) => sum + turn.expected.length, 0);
    console.log('# User-only extraction ' + version + (filter ? ' with exclusion rules' : ' raw') + '\n');
    console.log('Corpus', digest(cases), 'Prompt', digest([instructions, schema]), JSON.stringify(options));
    console.log(cases.length, 'turns,', total, 'expected facts');
    const variants = [
        { model: 'explicit', baseline: true }, { model: 'rules', baseline: true },
        ...models.map(model => ({ model, baseline: false }))
    ];
    for (const { model, baseline } of variants) {
        const identity = baseline ? undefined : await localModel(model);
        const times: number[] = [];
        const failures: string[] = [];
        const falseDrafts: string[] = [];
        const missed: string[] = [];
        let hits = 0, extra = 0, prohibited = 0, tokens = 0, calls = 0;
        for (const turn of cases) {
            const start = performance.now();
            try {
                let content: string;
                if (filter && skipBeforeInference(turn.text)) {
                    content = '{"facts":[]}';
                } else if (identity) {
                    calls++;
                    const result = await chat(identity.name, instructions, turn.text, schema);
                    tokens += result.tokens;
                    content = result.content;
                } else {
                    content = rules(turn.text, model === 'explicit');
                }
                const score = scoreFacts(turn, content);
                hits += score.hits;
                extra += score.extra;
                prohibited += score.prohibited;
                if (score.extra) falseDrafts.push(turn.id);
                if (score.misses) missed.push(turn.id);
            } catch {
                failures.push(turn.id);
                if (turn.expected.length) missed.push(turn.id);
                if (failures.length === 3 && failures.length === calls) throw Error('First three calls failed for ' + model);
            }
            times.push(performance.now() - start);
        }
        const precision = hits / (hits + extra || 1);
        console.log('\n##', model, identity?.digest ?? '');
        console.log('\n|Hits|Extra|Missed|Precision|Recall|Excluded drafts|Calls|Tokens|p95 ms|Errors|');
        console.log('|---|---|---|---|---|---|---|---|---|---|');
        console.log(`|${hits}|${extra}|${total-hits}|${precision.toFixed(3)}|${(hits/total).toFixed(3)}|${prohibited}|${calls}|${tokens}|${p95(times)}|${failures.length}|`);
        console.log('\nFalse drafts', falseDrafts.join(', ') || 'none');
        console.log('\nMissed', missed.join(', ') || 'none');
        console.log('\nFailed', failures.join(', ') || 'none');
        if (failures.length || prohibited || (identity && (precision < 0.9 || hits / total < 0.8))) process.exitCode = 1;
    }
}
