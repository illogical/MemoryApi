import { normalizeEntityNames } from '../utils/normalization';
import { Case, categories, loadCases, score, Score, tags, Task, variantHash, variants } from './ingestion';
import { readRows, Row, rowKey } from './runIngestion';

export type Entry = { row: Row, item: Case, result: Score };
type Counts = Pick<Score, 'tp' | 'fp' | 'fn'>;

const f1 = ({ tp, fp, fn }: Counts) => 2 * tp / (2 * tp + fp + fn || 1);
const total = (entries: Entry[], pick: (entry: Entry) => number) => entries.reduce((sum, entry) => sum + pick(entry), 0);
const share = (entries: Entry[], test: (entry: Entry) => boolean) => entries.filter(test).length / entries.length;
const percent = (value: number) => Number.isFinite(value) ? (value * 100).toFixed(1) : '–';
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length / 2) - 1] ?? 0;

// Averages the eight categories, so a model cannot win by favouring one.
export function categoryF1(entries: Entry[]): number {
    const hit: Record<string, number> = {}, said: Record<string, number> = {}, real: Record<string, number> = {};
    for (const { item, result } of entries) {
        const guess = result.predicted[0];
        real[item.category!] = (real[item.category!] ?? 0) + 1;
        if (guess) said[guess] = (said[guess] ?? 0) + 1;
        if (result.ok) hit[item.category!] = (hit[item.category!] ?? 0) + 1;
    }
    return categories.reduce((sum, name) => sum + 2 * (hit[name] ?? 0) / ((said[name] ?? 0) + (real[name] ?? 0) || 1), 0) / categories.length;
}
// Averages the cases, so one answer listing every tag cannot swamp the rest.
const caseF1 = (entries: Entry[]) => total(entries, entry => f1(entry.result)) / entries.length;
const pooled = (entries: Entry[]): Counts => ({
    tp: total(entries, entry => entry.result.tp), fp: total(entries, entry => entry.result.fp), fn: total(entries, entry => entry.result.fn)
});
const pooledF1 = (entries: Entry[]) => f1(pooled(entries));
const recall = (entries: Entry[]) => { const { tp, fn } = pooled(entries); return tp / (tp + fn); };
const precision = (entries: Entry[]) => { const { tp, fp } = pooled(entries); return tp / (tp + fp); };

// Redraws the cases at random to show how far a score could move with a different set of cases. Seeded, so reports repeat.
export function range(entries: Entry[], metric: (entries: Entry[]) => number, draws = 400): [number, number] {
    let seed = 42;
    const random = () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const scores = Array.from({ length: draws }, () => metric(entries.map(() => entries[Math.floor(random() * entries.length)])))
        .filter(Number.isFinite).sort((a, b) => a - b);
    return [scores[Math.floor(scores.length * 0.025)], scores[Math.ceil(scores.length * 0.975) - 1]];
}

// Exact two-sided sign test: how often a fair coin would split the changed cases at least this unevenly.
export function signTest(better: number, worse: number): number {
    const n = better + worse;
    let term = 0.5 ** n, tail = 0;
    for (let k = 0; k <= Math.min(better, worse); k++) {
        tail += term;
        term *= (n - k) / (k + 1);
    }
    return Math.min(1, 2 * tail);
}

const labelTasks: Task[] = ['classification', 'tagging', 'entities'];
const quality = (task: Task, { result }: Entry) => labelTasks.includes(task) ? f1(result) + (result.fp + result.fn ? 0 : 1) : result.ok ? 1 : 0;

export function versus(task: Task, entries: Entry[], base: Entry[] | undefined): string {
    if (!base) return '–';
    const before = new Map(base.map(entry => [entry.row.id, quality(task, entry)]));
    const change = entries.map(entry => Math.sign(quality(task, entry) - before.get(entry.row.id)!));
    const better = change.filter(n => n > 0).length, worse = change.filter(n => n < 0).length;
    return `${better}/${worse} ${signTest(better, worse) >= 0.05 ? 'unclear' : better > worse ? 'better' : 'worse'}`;
}

const withRange = (entries: Entry[], metric: (entries: Entry[]) => number) => {
    if (!entries.length) return '–';
    const [low, high] = range(entries, metric);
    return `${percent(metric(entries))} (${percent(low)}–${percent(high)})`;
};
const split = (entries: Entry[], seed: boolean) => entries.filter(entry => (entry.item.split === 'seed') === seed);

export function entityKind(entries: Entry[], kind: 'tools' | 'projects'): number {
    const sum = { tp: 0, fp: 0, fn: 0 };
    for (const { item, result } of entries) {
        const want = new Set(normalizeEntityNames(item.entities![kind]).map(name => name.toLowerCase()));
        const got = new Set(result.predicted.filter(name => name.startsWith(kind + ':')).map(name => name.slice(kind.length + 1).toLowerCase()));
        const tp = [...got].filter(name => want.has(name)).length;
        sum.tp += tp; sum.fp += got.size - tp; sum.fn += want.size - tp;
    }
    return f1(sum);
}
const expectsNothing = ({ item }: Entry) => !item.entities!.tools.length && !item.entities!.projects.length;

type Column = [string, (entries: Entry[]) => string | number];
const rejected: Column = ['Rejected', entries => total(entries, entry => entry.result.invalid)];
const columns: Record<Task, Column[]> = {
    classification: [
        ['F1 % (range)', entries => withRange(entries, categoryF1)],
        ['Benchmark correct %', entries => percent(share(split(entries, false), entry => entry.result.ok))],
        ['Seed correct %', entries => percent(share(split(entries, true), entry => entry.result.ok))], rejected
    ],
    tagging: [
        ['Benchmark F1 % (range)', entries => withRange(split(entries, false), caseF1)],
        ['Seed F1 % (range)', entries => withRange(split(entries, true), caseF1)],
        ['Precision %', entries => percent(precision(entries))], ['Recall %', entries => percent(recall(entries))], rejected
    ],
    summary: [
        ['Exact details kept % (range)', entries => withRange(entries, recall)],
        ['Format problems', entries => total(entries, entry => entry.result.invalid)],
        ['Length ratio', entries => (total(entries, entry => entry.result.ratio!) / entries.length).toFixed(2)]
    ],
    entities: [
        ['F1 % (range)', entries => withRange(entries, pooledF1)],
        ['Tools F1 %', entries => percent(entityKind(entries, 'tools'))], ['Projects F1 %', entries => percent(entityKind(entries, 'projects'))],
        ['Invented when none %', entries => percent(share(entries.filter(expectsNothing), entry => entry.result.fp > 0))], rejected
    ],
    suggestion: [
        ['Clean answers %', entries => percent(share(entries, entry => entry.result.ok))],
        ['Usable tags', entries => total(entries, entry => entry.result.tp)], ['Rejected tags', entries => total(entries, entry => entry.result.fp)],
        ['Tags per memory', entries => (total(entries, entry => entry.result.tp) / entries.length).toFixed(1)]
    ],
    aggregation: [
        ['Fully correct % (range)', entries => withRange(entries, all => share(all, entry => entry.result.ok))],
        ['Needed facts kept %', entries => percent(recall(entries))], ['Unwanted facts', entries => total(entries, entry => entry.result.fp)],
        ['Format problems', entries => total(entries, entry => entry.result.invalid)]
    ]
};

function details(task: Task, entries: Entry[]): string {
    // Suggestions need a person to judge usefulness, so list them.
    if (task === 'suggestion') return entries.map(({ item, result }) => `${item.id}: ${result.predicted.join(', ') || 'none'}`).join('; ');
    const failed = entries.filter(entry => !entry.result.ok);
    if (task === 'aggregation') return failed.map(({ item, result }) =>
        `${item.id}: ${[...result.flags!, ...result.predicted.map(fact => '+' + fact), result.fn && result.fn + ' missing'].filter(Boolean).join(' ')}`).join('; ');
    const mistakes = new Map<string, number>();
    for (const { item, result } of failed) {
        const wrong = task === 'classification' ? [`${item.category}→${result.predicted[0] ?? 'rejected'}`]
            : task === 'tagging' ? [...result.predicted.filter(tag => !item.tags!.includes(tag)).map(tag => '+' + tag),
                ...item.tags!.filter(tag => !result.predicted.includes(tag)).map(tag => '-' + tag)] : [item.id];
        for (const mistake of wrong) mistakes.set(mistake, (mistakes.get(mistake) ?? 0) + 1);
    }
    return [...mistakes].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([text, count]) => text + ' ' + count).join(', ');
}

type Conditions = Map<string, Map<string, Entry[]>>;

// Keeps only conditions that answered every case the run has reached, so a half-finished row is never compared with a full one.
export function finished(rows: Row[], task: Task, showRegression: boolean, models?: string[]): { conditions: Conditions, partial: string[], size: number } {
    const cases = new Map(loadCases(task, showRegression).filter(item => showRegression || item.split !== 'regression').map(item => [item.id, item]));
    const current = new Map(variants[task].map(variant => [variant.name, { variant, hash: variantHash(task, variant) }]));
    const relevant = rows.filter(row => row.task === task && cases.has(row.id) && current.get(row.variant)?.hash === row.prompt
        && (!models || models.includes(row.model)));
    const size = new Set(relevant.map(row => row.id)).size;
    const conditions: Conditions = new Map();
    const partial: string[] = [];
    for (const name of new Set(relevant.map(row => row.model + '@' + row.digest))) {
        const complete = new Map<string, Entry[]>();
        for (const { variant } of current.values()) {
            const found = relevant.filter(row => row.model + '@' + row.digest === name && row.variant === variant.name);
            if (found.length === size && size) {
                complete.set(variant.name, found.map(row => ({ row, item: cases.get(row.id)!, result: score(task, variant, cases.get(row.id)!, row.raw) })));
            } else if (found.length) partial.push(`${name.split('@')[0]} ${variant.name} (${found.length} of ${size})`);
        }
        if (complete.size) conditions.set(name, complete);
    }
    return { conditions, partial, size };
}

// Counts for each category or tag, pooled over the models that finished every prompt shown.
export function labelCounts(task: 'classification' | 'tagging', conditions: Conditions) {
    const shown = variants[task].map(variant => variant.name).filter(name => [...conditions.values()].some(model => model.has(name)));
    const included = [...conditions].filter(([, model]) => shown.every(name => model.has(name)));
    const expected = ({ item }: Entry) => task === 'tagging' ? item.tags! : [item.category!];
    const labels = (task === 'tagging' ? tags : categories).map(label => ({
        label,
        cases: (included[0]?.[1].get(shown[0]) ?? []).filter(entry => expected(entry).includes(label)).length,
        prompts: shown.map(name => {
            const entries = included.flatMap(([, model]) => model.get(name)!);
            const wanted = entries.filter(entry => expected(entry).includes(label));
            return {
                found: wanted.filter(entry => entry.result.predicted.includes(label)).length / wanted.length,
                wrong: entries.filter(entry => !expected(entry).includes(label) && entry.result.predicted.includes(label)).length
            };
        })
    }));
    return { shown, models: included.map(([name]) => name.split('@')[0]), labels };
}

export type ReportOptions = { regression?: boolean, details?: boolean, labels?: boolean, models?: string[] };

export function printReport(run: string, only: Task[], options: ReportOptions) {
    const rows = [...new Map(readRows(run).map(row => [rowKey(row), row])).values()];
    console.log(`# Ingestion evaluation ${run}\n`);
    if (!options.regression) console.log('The regression split is held back. Use --regression only to confirm a final choice.\n');
    console.log('Ranges cover 95% of redraws of the same cases. "vs v0" counts cases that got better/worse, and says unclear when chance could explain the split.');
    for (const task of only) {
        const { conditions, partial, size } = finished(rows, task, options.regression ?? false, options.models);
        console.log(`\n## ${task}\n`);
        if (partial.length) console.log(`Unfinished, so left out: ${partial.join(', ')}.\n`);
        if (!conditions.size) { console.log('No finished results.'); continue; }
        console.log(`Each row covers ${size} cases.\n`);
        const head = ['Model', 'Prompt', ...columns[task].map(([title]) => title), 'vs v0', 'Cut off', 'p50 ms'];
        console.log(`| ${head.join(' | ')} |\n|---|---|${'---:|'.repeat(head.length - 2)}`);
        const notes: string[] = [];
        for (const [name, model] of conditions) for (const [variant, entries] of model) {
            // Tiny-Tower timings where it has any, so a column never mixes two machines.
            const local = entries.filter(entry => entry.row.label === 'tiny-tower');
            const speed = middle((local.length ? local : entries).map(entry => entry.row.ms - entry.row.loadMs));
            console.log(`| ${[name.split('@')[0], variant, ...columns[task].map(([, value]) => value(entries)),
                variant === 'v0' ? '–' : versus(task, entries, model.get('v0')), entries.filter(entry => entry.row.done === 'length').length, speed].join(' | ')} |`);
            if (options.details) notes.push(`- ${name} ${variant}: ${details(task, entries) || 'no mistakes'}`);
        }
        if (notes.length) console.log('\n' + notes.join('\n'));
        if (options.labels && (task === 'classification' || task === 'tagging')) {
            const { shown, models, labels } = labelCounts(task, conditions);
            console.log(`\n### Each ${task === 'tagging' ? 'tag' : 'category'}\n`);
            if (!models.length) { console.log('No model has finished every prompt yet.'); continue; }
            console.log(`Share found / times wrongly added, over ${models.join(', ')}.\n`);
            console.log(`| Label | Cases | ${shown.join(' | ')} |\n|---|---:|${'---:|'.repeat(shown.length)}`);
            const last = shown.length - 1;
            for (const row of labels.sort((a, b) => b.prompts[last].wrong - a.prompts[last].wrong)) {
                console.log(`| ${row.label} | ${row.cases} | ${row.prompts.map(({ found, wrong }) => `${Number.isFinite(found) ? Math.round(found * 100) + '%' : '–'} / ${wrong}`).join(' | ')} |`);
            }
        }
    }
}
