import { writeFileSync } from 'node:fs';
// Keep the new entry point native ESM without changing the existing package format.
writeFileSync(new URL('../../dist/theme/package.json', import.meta.url), '{"type":"module"}\n');
