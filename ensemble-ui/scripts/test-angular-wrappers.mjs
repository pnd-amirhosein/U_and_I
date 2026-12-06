// Run after a full build and explicit sync:angular. This is a separate consumer
// test, not a build gate and not an installer. Use the consumer's own CLI.
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { collectPackageFiles } from './_shared/package-exports.mjs';
import { auditFrameworks } from './_shared/framework-audit.mjs';
import { verifyAngularConsumer } from './_shared/angular-dev-package.mjs';
import { log, runMain } from './_shared/logger.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const app = resolve(root, '../ensemble-angular');
await runMain('Angular wrapper contracts', async () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const report = await auditFrameworks(root);
  if (!report.exportTargets.passed) throw new Error(`Incomplete compiled distribution. Run npm run build first.\n${report.exportTargets.errors.join('\n')}`);
  const angular = report.comparisons.find(item => item.kind === 'angular');
  if (!angular || angular.count !== report.core.components || angular.issues.length || !report.angularRegistration || report.angularRegistration.issues.length) {
    throw new Error('Generated Angular wrapper contract or registration import mismatch. Review npm run audit:frameworks.');
  }
  const installed = join(app, 'node_modules', 'ensemble-ui');
  const peers = verifyAngularConsumer(app, pkg.version);
  await collectPackageFiles(installed, JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8')));
  for (const name of Object.keys(peers)) log.success(`Shared peer: ${name}`);
  const cli = join(app, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
  if (!existsSync(cli)) throw new Error('Angular CLI missing in ensemble-angular. Install the showcase dependencies first.');
  const env = {...process.env};
  if (!env.CHROME_BIN) {
    // Reuse the same Chromium installation as our native browser diagnostic
    // when it is available; otherwise Karma resolves its normal Chrome path.
    try {
      const {default: puppeteer} = await import('puppeteer');
      const executable = puppeteer.executablePath();
      if (existsSync(executable)) env.CHROME_BIN = executable;
    } catch { /* system Chrome or explicitly configured CHROME_BIN */ }
  }
  const result = spawnSync(process.execPath, [cli, 'test', '--watch=false', '--browsers=ChromeHeadless', '--include=src/app/wrapper-contracts.spec.ts'], { cwd: app, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Angular wrapper browser tests failed (${result.signal ?? result.status})`);
  log.done(`Angular wrapper contracts passed against local EUI ${pkg.version} snapshot.`);
});
