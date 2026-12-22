/**
 * Readiness evaluation for `GET /api/health` (the Docker HEALTHCHECK target).
 *
 * Core checks (SQL, vector) decide the HTTP status: search and review need
 * both. Optional checks (graph, inference) are reported but never fail the
 * endpoint: Neo4j is optional by design (AGENTS.md), and the ingestion models
 * are only needed for writes, not for search.
 */
export type HealthCheckName = 'sql' | 'vector' | 'graph' | 'inference';

export interface HealthProbe {
    name: HealthCheckName;
    core: boolean;
    /** Resolves true when reachable; false, a rejection or a timeout means unreachable. */
    check: () => Promise<boolean>;
}

export interface HealthReport {
    status: 'ok' | 'degraded' | 'unavailable';
    ready: boolean;
    summary: string;
    checks: Record<string, 'up' | 'down'>;
}

export const DEFAULT_PROBE_TIMEOUT_MS = 3000;

async function runProbe(probe: HealthProbe, timeoutMs: number): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<boolean>(resolve => {
        timer = setTimeout(() => resolve(false), timeoutMs);
    });
    try {
        return await Promise.race([probe.check().catch(() => false), timeout]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function evaluateHealth(
    probes: HealthProbe[],
    timeoutMs: number = DEFAULT_PROBE_TIMEOUT_MS,
): Promise<HealthReport> {
    const results = await Promise.all(probes.map(async probe => ({
        probe,
        up: await runProbe(probe, timeoutMs),
    })));

    const checks: Record<string, 'up' | 'down'> = {};
    for (const { probe, up } of results) checks[probe.name] = up ? 'up' : 'down';

    const coreDown = results.filter(r => r.probe.core && !r.up).map(r => r.probe.name);
    const optionalDown = results.filter(r => !r.probe.core && !r.up).map(r => r.probe.name);

    if (coreDown.length > 0) {
        return { status: 'unavailable', ready: false, summary: `Unreachable: ${coreDown.join(', ')}`, checks };
    }
    if (optionalDown.length > 0) {
        return { status: 'degraded', ready: true, summary: `Degraded: ${optionalDown.join(', ')} unavailable`, checks };
    }
    return { status: 'ok', ready: true, summary: 'SQL, vector, graph and inference reachable', checks };
}
