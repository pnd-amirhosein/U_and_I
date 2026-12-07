// Optional diagnostic. Never builds, installs, polyfills a DOM, or certifies
// framework hydration. Run from a complete build with real dependencies.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inventory } from './_shared/api-contracts.mjs';
import { serverCases } from './framework/ssr-contracts.mjs';
import { runSsrProcess } from './_shared/ssr-process.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const tags = Object.keys(inventory(root).components);
const worker = fileURLToPath(new URL('./framework/ssr-worker.mjs', import.meta.url));
const results = [];
for (const name of serverCases) {
    const result = runSsrProcess({ root, worker, name, tags });
    results.push(result);
    console.error(`${result.passed ? 'PASS' : 'FAIL'} SSR ${name}${result.error ? ': ' + result.error : ''}`);
}
const passed = results.every(result => result.passed);
console.log(JSON.stringify({ schema: 1, sourceVersion: pkg.version, freshnessVerified: false, node: process.version,
    method: 'Fresh DOM-free Node process per group; real public imports, native registration calls, theme helpers, Angular imports with compiler preloaded, React and Vue representative server rendering. No framework hydration.',
    tags, passed, results }, null, 2));
if (!passed) process.exitCode = 1;
