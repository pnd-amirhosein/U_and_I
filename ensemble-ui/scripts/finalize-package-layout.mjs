import { fileURLToPath } from 'node:url';
import { finalizeCore, finalizeWrapper, finalizeAngular } from './_shared/package-layout.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const stage = process.argv[2];
try {
    const result = stage === 'core' ? finalizeCore(root) : stage === 'angular' ? finalizeAngular(root) : finalizeWrapper(root, stage);
    console.log(`Package layout ${stage}: ${JSON.stringify(result)}`);
} catch (error) { console.error(`Package layout ${stage}: ${error.message}`); process.exitCode = 1; }
