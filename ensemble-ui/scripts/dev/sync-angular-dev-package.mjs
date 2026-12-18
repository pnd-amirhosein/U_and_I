import { existsSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { log, runMain } from '../_shared/logger.mjs';
import { listAngularSnapshotFiles, syncAngularSnapshot } from '../_shared/angular-dev-package.mjs';

const UI_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP_ROOT = resolve(UI_ROOT, '../ensemble-angular');

await runMain('Angular development package synchronization', async () => {
  if (!existsSync(APP_ROOT)) { log.warn('Skipped: ensemble-angular is not checked out.'); return; }
  const pkg = JSON.parse(readFileSync(join(UI_ROOT, 'package.json'), 'utf8'));
  for (const entry of ['./angular', './angular/forms']) {
    const target = pkg.exports?.[entry]?.import;
    if (!target || !existsSync(resolve(UI_ROOT, target))) {
      throw new Error(`Missing compiled ${entry} entrypoint. Run npm run build first.`);
    }
  }
  log.step('Reading local npm package file inventory (offline, no lifecycle scripts)');
  const files = listAngularSnapshotFiles(UI_ROOT, pkg.version);
  log.step('Synchronizing local package snapshot without npm install');
  const result = await syncAngularSnapshot(UI_ROOT, APP_ROOT, pkg.version, files);
  for (const peer of Object.keys(result.peers)) log.success(`Shared peer: ${peer}`);
  for (const name of result.linked) log.success(`Reused installed EUI runtime: ${name}`);
  await rm(join(APP_ROOT, '.angular', 'cache'), { recursive: true, force: true });
  log.done(`Angular showcase is using EUI ${pkg.version} (${result.files} package files, shared Angular peers).`);
});
