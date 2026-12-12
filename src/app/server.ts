import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import express from 'express';

export function standaloneAssetPaths() {
    const entry = fileURLToPath(import.meta.url);
    const entryDirectory = path.dirname(entry);
    const root = path.extname(entry) === '.ts'
        ? path.join(entryDirectory, '..', '..')
        : entryDirectory;

    return {
        publicPath: path.join(root, 'public'),
        promptPath: path.join(root, 'src', 'prompts'),
        tagsPath: path.join(root, 'src', 'samples', 'allTags.json'),
    };
}

export async function startStandalone() {
    const assets = standaloneAssetPaths();
    const { config, reconfigure } = await import('../services/configService.js');
    reconfigure({
        PROMPT_TEMPLATE_BASE_PATH: process.env.PROMPT_TEMPLATE_BASE_PATH || assets.promptPath,
        TAGS_FILE_PATH: process.env.TAGS_FILE_PATH || assets.tagsPath,
    });

    const { buildRouter, initialize } = await import('./index.js');
    const app = express();
    app.use(express.json());
    app.use(express.static(assets.publicPath));
    app.use(buildRouter());

    await initialize();
    const onListening = () => {
        console.log(`Server running on port ${config.PORT}`);
    };
    const bindHost = process.env.MEMORYAPI_BIND_HOST;
    return bindHost
        ? app.listen(config.PORT, bindHost, onListening)
        : app.listen(config.PORT, onListening);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    startStandalone().catch(error => {
        console.error('MemoryApi startup failed:', error);
        process.exitCode = 1;
    });
}
