import { assertNotProduction } from '../services/memoryEnvironmentService';

async function initializeDatabase(): Promise<void> {
    assertNotProduction('initSqlDb');
    const { sqlService } = await import('../services/sqlService.js');
    try {
        await sqlService.waitUntilReady();
        console.log('SQLite schema is ready.');
    } finally {
        await sqlService.close();
    }
}

initializeDatabase().catch(error => {
    console.error('Unable to initialize SQLite:', error);
    process.exitCode = 1;
});
