import { evaluateHealth, type HealthProbe } from '../../app/health.js';

const up = async () => true;
const down = async () => false;
const throws = async (): Promise<boolean> => { throw new Error('connection refused'); };
const hangs = () => new Promise<boolean>(() => { /* never settles */ });

function probes(overrides: Partial<Record<HealthProbe['name'], () => Promise<boolean>>> = {}): HealthProbe[] {
    return [
        { name: 'sql', core: true, check: overrides.sql ?? up },
        { name: 'vector', core: true, check: overrides.vector ?? up },
        { name: 'graph', core: false, check: overrides.graph ?? up },
        { name: 'inference', core: false, check: overrides.inference ?? up },
    ];
}

describe('evaluateHealth', () => {
    it('is ok when every check is up', async () => {
        const report = await evaluateHealth(probes());
        expect(report.status).toBe('ok');
        expect(report.ready).toBe(true);
        expect(report.checks).toEqual({ sql: 'up', vector: 'up', graph: 'up', inference: 'up' });
    });

    it('stays ready but degraded when only optional checks are down', async () => {
        const report = await evaluateHealth(probes({ graph: down, inference: throws }));
        expect(report.status).toBe('degraded');
        expect(report.ready).toBe(true);
        expect(report.summary).toContain('graph');
        expect(report.summary).toContain('inference');
    });

    it('is unavailable when a core check is down or throws', async () => {
        const report = await evaluateHealth(probes({ vector: throws, graph: down }));
        expect(report.status).toBe('unavailable');
        expect(report.ready).toBe(false);
        expect(report.summary).toBe('Unreachable: vector');
        expect(report.checks.graph).toBe('down');
    });

    it('treats a check that never settles as down after the timeout', async () => {
        const report = await evaluateHealth(probes({ sql: hangs }), 20);
        expect(report.ready).toBe(false);
        expect(report.checks.sql).toBe('down');
    });
});
