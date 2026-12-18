import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { log, runMain } from '../_shared/logger.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const TARGETS = [
  'packages/react',
  'packages/vue',
  'angular-build/src/generated'
];

await runMain('Generated wrapper cleanup', async () => {
  log.title('Ensemble UI · Clean Generated Output');

  for (const target of TARGETS) {
    log.step(`Removing ${target}`);
    await rm(path.resolve(ROOT, target), { recursive: true, force: true });
  }

  log.done(`Removed ${TARGETS.length} generated output directories.`);
});
