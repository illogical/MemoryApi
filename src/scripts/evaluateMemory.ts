async function main() {
    if (process.env.MEMORY_DATA_ENV !== 'test') throw Error('Requires MEMORY_DATA_ENV=test');
    process.env.DOTENV_CONFIG_QUIET = 'true';
    const { assertNotProduction, getCurrentEnvironment } = await import('../services/memoryEnvironmentService');
    assertNotProduction('evaluateMemory');
    if (getCurrentEnvironment() !== 'test') throw Error('Requires MEMORY_DATA_ENV=test');
    const [task, ...args] = process.argv.slice(2);
    const names = (key: string) => args.filter(arg => arg.startsWith('--' + key + '='))
        .flatMap(arg => arg.slice(key.length + 3).split(','));
    const models = names('model');
    const embeddings = names('embedding');
    if (names('prompt').length > 1) throw Error('Choose one prompt per run');
    if (args.some(arg => !/^--(model|embedding)=[\w.:/-]+(,[\w.:/-]+)*$/.test(arg) &&
        !(task === 'facts' && /^(--prompt=v[12]|--filter)$/.test(arg)) && !(task === 'retrieval' && arg === '--prefix'))) throw Error('Use --model=name, --embedding=name, --filter or --prompt=v1|v2');
    if (task === 'facts' && !embeddings.length) {
        const { evaluateFacts } = await import('../evaluation/evaluateFacts');
        await evaluateFacts(models.length ? models : ['qwen3.5:4b'], args.includes('--prompt=v2') ? 'v2' : 'v1', args.includes('--filter'));
    } else if (task === 'retrieval') {
        const { evaluateRetrieval } = await import('../evaluation/evaluateRetrieval');
        await evaluateRetrieval(embeddings.length ? embeddings : ['nomic-embed-text:v1.5'], models, args.includes('--prefix'));
    } else throw Error('Choose retrieval or facts with a chat model');
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
