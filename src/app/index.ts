import { Router, type Request, type Response } from 'express';
import { memoryRouter, initializeMemorySystem, memorySystem } from './memoryAPI';
import { reviewRouter } from './reviewAPI';
import { evaluateHealth, type HealthReport } from './health';

/**
 * The API router, mounted at the process root by src/app/server.ts. Route
 * strings carry no base path; keep it that way so a reverse proxy (the host's
 * `tailscale serve`) can front the app without rewriting.
 */
export function buildRouter(): Router {
    const router = Router();

    // Readiness for the Docker HEALTHCHECK and the tailnet: 200 when the core
    // stores answer, 503 otherwise. See ./health.ts for what counts as core.
    router.get('/api/health', async (_req: Request, res: Response) => {
        const report = await getHealth();
        res.status(report.ready ? 200 : 503).json(report);
    });

    router.use('/api', memoryRouter);
    router.use('/api', reviewRouter);

    // Unknown API routes get JSON, not Express's HTML 404 page.
    router.use('/api', (req: Request, res: Response) => {
        res.status(404).json({ error: 'Not found', path: req.originalUrl });
    });
    return router;
}

/**
 * Initializes the memory system (Qdrant/Neo4j/SQLite connections). Must be
 * called after any config overrides (see src/app/server.ts) have been
 * applied, since memoryAPI.ts's module-scope MemoryRAGSystem construction
 * already read the current config the moment it was first imported.
 */
export async function initialize(): Promise<void> {
    try {
        await initializeMemorySystem();
        console.log('Memory system initialized successfully.');
    } catch (err) {
        console.error('Failed to initialize memory system:', err);
        console.log('Server starting despite initialization failure (Degraded Mode).');
    }
}

export async function dispose(): Promise<void> {
    await memorySystem.dispose();
}

/** Reuses the same per-store checks the /api/status/* routes already expose. */
export async function getHealth(): Promise<HealthReport> {
    const reachable = (count: () => Promise<number>) => async () => (await count()) >= 0;
    return evaluateHealth([
        { name: 'sql', core: true, check: reachable(() => memorySystem.getSqlStatus()) },
        { name: 'vector', core: true, check: reachable(() => memorySystem.getVectorStatus()) },
        { name: 'graph', core: false, check: reachable(() => memorySystem.getGraphStatus()) },
        { name: 'inference', core: false, check: async () => memorySystem.getInferenceStatus().active },
    ]);
}
