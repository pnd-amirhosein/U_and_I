import { existsSync } from 'node:fs';
import { log, runMain } from '../_shared/logger.mjs';
import { run } from '../_shared/process.mjs';

await runMain('Angular development orchestration', async () => {
  log.title('Ensemble UI · Angular Dev', 'Build and synchronize the local package snapshot, then launch the Angular demo.');

  if (!existsSync('../ensemble-angular')) { log.warn('Skipped: ensemble-angular is not checked out.'); return; }

  log.step('Building Ensemble UI');
  run('npm run build');
  log.success('Ensemble UI build completed.');

  log.step('Synchronizing the Angular consumer package');
  run('npm run sync:angular');

  log.step('Starting Angular demo');
  run('npm run start', { cwd: '../ensemble-angular' });
});
