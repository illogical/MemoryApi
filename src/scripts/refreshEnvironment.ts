import { assertNotProduction, describeMemoryStorageTargets, getCurrentEnvironment } from '../services/memoryEnvironmentService';
import { execFileSync } from 'child_process';

/**
 * Convenience wrapper: resets then seeds the current non-production environment.
 *
 * Usage:
 *   cross-env MEMORY_DATA_ENV=development bun src/scripts/refreshEnvironment.ts
 *   cross-env MEMORY_DATA_ENV=test bun src/scripts/refreshEnvironment.ts
 */
async function main(): Promise<void> {
    const env = getCurrentEnvironment();
    assertNotProduction('refreshEnvironment');

    console.log(`=== Refresh ${env} Environment ===`);
    console.log(`Storage targets: ${describeMemoryStorageTargets()}\n`);

    console.log('Step 1/2: Resetting...');
    // process.execPath is the runtime running this script, so each child runs on the same one.
    execFileSync(process.execPath, ['src/scripts/resetEnvironment.ts'], { stdio: 'inherit', env: process.env });

    console.log('\nStep 2/2: Seeding...');
    execFileSync(process.execPath, ['src/scripts/seedEnvironment.ts'], { stdio: 'inherit', env: process.env });

    console.log(`\n=== ${env} environment refresh complete ===`);
}

main().catch((err) => {
    console.error('[refreshEnvironment] Error:', err);
    process.exit(1);
});
