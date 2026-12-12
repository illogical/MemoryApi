import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const workingDirectory = await mkdtemp(path.join(tmpdir(), 'memoryapi-import-'));
try {
    const probe = `
        import assert from 'node:assert/strict';
        import { readFile, readdir } from 'node:fs/promises';
        import net from 'node:net';
        import path from 'node:path';
        import { pathToFileURL } from 'node:url';

        let networkCalls = 0;
        const rejectNetwork = () => {
            networkCalls++;
            throw new Error('Unexpected network call during import');
        };
        net.Server.prototype.listen = rejectNetwork;
        net.Socket.prototype.connect = rejectNetwork;
        globalThis.fetch = rejectNetwork;

        const { standaloneAssetPaths, startStandalone } = await import(pathToFileURL(process.argv[2]));
        assert.equal(typeof startStandalone, 'function');
        assert.equal(networkCalls, 0);
        assert.deepEqual(await readdir(process.cwd()), []);

        const { publicPath, promptPath, tagsPath } = standaloneAssetPaths();
        assert.match(await readFile(path.join(publicPath, 'index.html'), 'utf8'), /<html/i);
        assert.ok((await readFile(path.join(publicPath, 'app.js'), 'utf8')).includes('fetch('));
        for (const prompt of ['categorization.txt', 'tagging.txt', 'memory_summary.txt']) {
            assert.ok((await readFile(path.join(promptPath, prompt), 'utf8')).trim());
        }
        for (const file of [tagsPath, path.join(path.dirname(tagsPath), 'allCategories.json')]) {
            assert.ok(await readFile(file, 'utf8'));
            JSON.parse(await readFile(file, 'utf8'));
        }
    `;
    const result = spawnSync(process.execPath, [
        '--input-type=module', '--eval', probe, 'import-probe', path.resolve('dist/index.js'),
    ], {
        cwd: workingDirectory,
        encoding: 'utf8',
        timeout: 10_000,
        env: { ...process.env, MEMORY_DATA_ENV: 'test', MEMORY_ALLOW_PRODUCTION_WRITES: 'false' },
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '', 'Compiled import should be quiet');
    console.log('Compiled import and packaged assets passed.');
} finally {
    await rm(workingDirectory, { recursive: true, force: true });
}
