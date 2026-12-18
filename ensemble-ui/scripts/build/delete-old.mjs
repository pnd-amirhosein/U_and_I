import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { log, runMain } from '../_shared/logger.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const TARGETS = [
  'dist',
  'dist-angular',
  'dist-react',
  'dist-vue',
  'www',
  'loader',
  'dist-tokens',
  'scripts/metadata/generated'
];

await runMain('Build artifact cleanup', async () => {
  log.title('Ensemble UI · Purge Previous Build');

  for (const target of TARGETS) {
    log.step(`Removing ${target}`);
    await rm(path.resolve(ROOT, target), { recursive: true, force: true });
  }

  log.done(`Removed ${TARGETS.length} previous build locations.`);
});
