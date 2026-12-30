import { assertTestEnvironment } from '../services/memoryEnvironmentService';
import { Task, tasks } from '../evaluation/ingestion';
import { printReport } from '../evaluation/ingestionReport';
import { printStatus, runIngestion } from '../evaluation/runIngestion';

async function main() {
    assertTestEnvironment('evaluateIngestion');
    const [command, ...args] = process.argv.slice(2);
    const flags = ['regression', 'details', 'labels', 'holdout'];
    const known = ['run', 'server', 'host', 'label', 'model', 'task', 'limit', 'rounds', 'variant'];
    for (const arg of args) {
        const [name, value] = arg.replace(/^--/, '').split('=');
        if (!arg.startsWith('--') || !(value ? known.includes(name) : flags.includes(name))) throw Error('Unknown option ' + arg);
    }
    const value = (name: string) => args.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
    const run = value('run') ?? '';
    if (!/^[\w.-]+$/.test(run)) throw Error('Name the run, for example --run=2026-12-29-overnight');
    const chosen = (value('task')?.split(',') ?? tasks) as Task[];
    if (chosen.some(task => !tasks.includes(task))) throw Error('Tasks are ' + tasks.join(', '));

    if (command === 'status') printStatus(run);
    else if (command === 'report') printReport(run, chosen, {
        regression: args.includes('--regression'), details: args.includes('--details'), labels: args.includes('--labels'), models: value('model')?.split(',')
    });
    else if (command === 'run') {
        const label = value('label') ?? 'local';
        if (!/^[\w-]+$/.test(label)) throw Error('Use letters, numbers and hyphens in --label');
        const models = value('model')?.split(',') ?? [];
        if (!models.length) throw Error('Choose models with --model=a,b');
        const server = value('server');
        if (!server) throw Error('Name the machine as LMApi lists it, for example --server=Localhost');
        const limit = Number(value('limit') ?? 0);
        if (!Number.isInteger(limit) || limit < 0) throw Error('--limit must be a whole number');
        const rounds = Number(value('rounds') ?? 1);
        if (!Number.isInteger(rounds) || rounds < 1) throw Error('--rounds must be 1 or more');
        const names = value('variant')?.split(',');
        await runIngestion({ holdout: args.includes('--holdout'), variants: names, run, rounds, label, models, tasks: chosen, limit, server, host: value('host') });
    } else throw Error('Use run, status or report');
}

main().catch(error => {
    console.error((error as Error).message);
    process.exitCode = 1;
});
