import { createRequire } from 'node:module';
import { runServerCase } from './ssr-contracts.mjs';
const [name, json] = process.argv.slice(2);
const evidence = await runServerCase(name, {
    load: specifier => import(specifier), require: createRequire(import.meta.url), tags: JSON.parse(json),
});
// Sentinel separates the result from library-generated stdout. Do not force
// process.exit: unhandled rejections and a non-terminating process must fail.
console.log('EUI_SSR_RESULT ' + JSON.stringify({ name, evidence }));
