import { cp, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

await build({
    entryPoints: ['src/app/server.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: 'dist/index.js',
});

await mkdir('dist/src/samples', { recursive: true });
await Promise.all([
    cp('public', 'dist/public', { recursive: true }),
    cp('src/prompts', 'dist/src/prompts', { recursive: true }),
    cp('src/samples/allTags.json', 'dist/src/samples/allTags.json'),
    cp('src/samples/allCategories.json', 'dist/src/samples/allCategories.json'),
]);
