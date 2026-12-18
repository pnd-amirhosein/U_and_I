import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile, readFile, lstat, realpath, readdir, rename, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { verifyAngularConsumer, listAngularSnapshotFiles, syncAngularSnapshot, verifyAngularSnapshotContents } from '../../_shared/angular-dev-package.mjs';

const version = '0.0.55';
const peers = ['@angular/core', '@angular/common', '@angular/forms', '@angular/platform-browser', 'rxjs'];
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'eui-angular-peers-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const app = join(root, 'app');
  const installed = join(app, 'node_modules', '@ilecy/ensemble-ui');
  async function write(file, value) {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, value);
  }
  async function peer(location, name) {
    const directory = join(location, 'node_modules', name);
    await write(join(directory, 'package.json'), JSON.stringify({ name, version: '20.3.0', main: 'index.js' }));
    await write(join(directory, 'index.js'), 'module.exports = {};');
  }
  await write(join(app, 'package.json'), '{"name":"fixture-app"}');
  await write(join(installed, 'package.json'), JSON.stringify({ name: '@ilecy/ensemble-ui', version, exports: {
    './angular': { import: './dist-angular/angular.mjs' },
    './angular/forms': { import: './dist-angular/forms.mjs' },
  }}));
  for (const entry of ['angular.mjs', 'forms.mjs']) await write(join(installed, 'dist-angular', entry), 'export {};');
  for (const name of peers) await peer(app, name);
  return { root, app, installed, peer };
}

test('packed Angular entrypoints resolve the same physical runtime peers as the app', async t => {
  const { app } = await fixture(t);
  assert.deepEqual(Object.keys(verifyAngularConsumer(app, version)), peers);
});
test('rejects separately installed Angular Forms even at an identical version', async t => {
  const { app, installed, peer } = await fixture(t);
  await peer(installed, '@angular/forms');
  assert.throws(() => verifyAngularConsumer(app, version), /Duplicate Angular peer @angular\/forms/);
});
test('rejects live package links instead of relying on preserveSymlinks', async t => {
  const { root, app, installed } = await fixture(t);
  const library = join(root, 'library');
  await mkdir(library);
  await writeFile(join(library, 'package.json'), '{}');
  await rm(installed, { recursive: true });
  await symlink(library, installed, process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => verifyAngularConsumer(app, version), /live Ensemble UI link/);
});
test('rejects stale versions and missing forms artifacts', async t => {
  const { app, installed } = await fixture(t);
  assert.throws(() => verifyAngularConsumer(app, '0.0.53'), /expected 0.0.53/);
  await rm(join(installed, 'dist-angular', 'forms.mjs'));
  assert.throws(() => verifyAngularConsumer(app, version), /missing the compiled .\/angular\/forms entrypoint/);
});

async function snapshotFixture(t) {
  const f = await fixture(t);
  const ui = join(f.root, 'library with spaces');
  const pkg = JSON.parse(await readFile(join(f.installed, 'package.json'), 'utf8'));
  pkg.files = ['dist-angular/'];
  pkg.dependencies = { 'runtime-fixture': '^1.0.0', 'tslib': '^2.0.0' };
  // Even an accidentally duplicated peer dependency must not be linked.
  pkg.peerDependencies = { '@angular/forms': '^20.0.0' };
  pkg.dependencies['@angular/forms'] = '^20.0.0';
  pkg.scripts = { prepack: 'node -e "process.exit(87)"' };
  await mkdir(join(ui, 'dist-angular'), { recursive: true });
  await writeFile(join(ui, 'package.json'), JSON.stringify(pkg));
  await writeFile(join(ui, 'dist-angular', 'angular.mjs'), 'export const fresh = true;');
  await writeFile(join(ui, 'dist-angular', 'forms.mjs'), 'export {};');
  await writeFile(join(ui, 'private-source.ts'), 'never copied');
  await writeFile(join(f.app, 'package-lock.json'), 'consumer lock unchanged');
  await f.peer(ui, 'runtime-fixture');
  await f.peer(ui, '@angular/forms');
  await f.peer(f.app, 'tslib');
  const files = ['package.json', 'dist-angular/angular.mjs', 'dist-angular/forms.mjs'];
  return { ...f, ui, files };
}

test('offline npm pack inventory uses published files and does not execute prepack', async t => {
  const { ui, files } = await snapshotFixture(t);
  // npm sets npm_execpath on supported tooling invocations. Direct node test
  // runs without npm may supply the same entrypoint explicitly.
  const npmPath = process.env.npm_execpath;
  assert.ok(npmPath, 'Run via npm run test:tooling');
  const actual = listAngularSnapshotFiles(ui, version, npmPath);
  assert.deepEqual(actual.sort(), [...files].sort());
});
test('offline snapshot replaces a live junction, preserves source and consumer locks, and shares peers', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  const originalManifest = await readFile(join(app, 'package.json'), 'utf8');
  await rm(installed, { recursive: true });
  await symlink(ui, installed, process.platform === 'win32' ? 'junction' : 'dir');
  const result = await syncAngularSnapshot(ui, app, version, files);
  assert.deepEqual(result.linked, ['runtime-fixture']);
  assert.deepEqual(Object.keys(result.peers), peers);
  assert.equal((await lstat(installed)).isSymbolicLink(), false);
  assert.equal(await readFile(join(installed, 'dist-angular', 'angular.mjs'), 'utf8'), 'export const fresh = true;');
  assert.equal(await realpath(join(installed, 'node_modules', 'runtime-fixture')), await realpath(join(ui, 'node_modules', 'runtime-fixture')));
  assert.deepEqual(await readdir(join(installed, 'node_modules')), ['runtime-fixture']);
  assert.equal(await readFile(join(ui, 'private-source.ts'), 'utf8'), 'never copied');
  await assert.rejects(lstat(join(installed, 'private-source.ts')), { code: 'ENOENT' });
  assert.equal(await readFile(join(app, 'package.json'), 'utf8'), originalManifest);
  assert.equal(await readFile(join(app, 'package-lock.json'), 'utf8'), 'consumer lock unchanged');
  assert.ok(!(await readdir(join(app, 'node_modules'))).some(name => name.startsWith('.eui-sync-')));
});
test('repeated offline snapshots remove stale outputs and retain existing consumer dependencies', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  await syncAngularSnapshot(ui, app, version, files);
  await writeFile(join(installed, 'stale.js'), 'old');
  await writeFile(join(ui, 'dist-angular', 'angular.mjs'), 'export const fresh = 2;');
  await syncAngularSnapshot(ui, app, version, files);
  await assert.rejects(lstat(join(installed, 'stale.js')), { code: 'ENOENT' });
  assert.equal(await readFile(join(installed, 'dist-angular', 'angular.mjs'), 'utf8'), 'export const fresh = 2;');
  assert.deepEqual(Object.keys(verifyAngularConsumer(app, version)), peers);
});
test('missing runtime package or unsafe inventory fails before replacing the old installation', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  const prior = await readFile(join(installed, 'package.json'), 'utf8');
  await assert.rejects(syncAngularSnapshot(ui, app, version, [...files, '../outside']), /Invalid packed file/);
  await rm(join(ui, 'node_modules', 'runtime-fixture'), { recursive: true });
  await assert.rejects(syncAngularSnapshot(ui, app, version, files), /Missing installed EUI runtime dependency runtime-fixture/);
  assert.equal(await readFile(join(installed, 'package.json'), 'utf8'), prior);
});
test('failed entrypoint verification restores the previous live junction and leaves its target intact', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  await rm(installed, { recursive: true });
  await symlink(ui, installed, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(syncAngularSnapshot(ui, app, version, files.filter(f => !f.endsWith('forms.mjs'))), /missing the compiled/);
  assert.equal((await lstat(installed)).isSymbolicLink(), true);
  assert.equal(await realpath(installed), await realpath(ui));
  assert.equal(await readFile(join(ui, 'dist-angular', 'forms.mjs'), 'utf8'), 'export {};');
  assert.ok(!(await readdir(join(app, 'node_modules'))).some(name => name.startsWith('.eui-sync-')));
});
test('missing Angular consumer peer is reported without touching the old package', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  const prior = await readFile(join(installed, 'package.json'), 'utf8');
  await rm(join(app, 'node_modules', '@angular/forms'), { recursive: true });
  await assert.rejects(syncAngularSnapshot(ui, app, version, files), /Missing consumer peer @angular\/forms/);
  assert.equal(await readFile(join(installed, 'package.json'), 'utf8'), prior);
});

test('sync:angular command succeeds with an unreachable registry and clears cache after verification', async t => {
  const { root, ui, app } = await snapshotFixture(t);
  const library = join(root, 'ensemble-ui');
  const showcase = join(root, 'ensemble-angular');
  await rename(ui, library);
  await rename(app, showcase);
  const packagePath = join(library, 'package.json');
  const pkg = JSON.parse(await readFile(packagePath, 'utf8'));
  pkg.scripts['sync:angular'] = 'node scripts/dev/sync-angular-dev-package.mjs';
  await writeFile(packagePath, JSON.stringify(pkg));
  await mkdir(join(library, 'scripts', '_shared'), { recursive: true });
  await mkdir(join(library, 'scripts', 'dev'), { recursive: true });
  for (const file of ['dev/sync-angular-dev-package.mjs', '_shared/angular-dev-package.mjs', '_shared/logger.mjs']) {
    await copyFile(new URL(`../../${file}`, import.meta.url), join(library, 'scripts', file));
  }
  await mkdir(join(showcase, '.angular', 'cache'), { recursive: true });
  await writeFile(join(showcase, '.angular', 'cache', 'old'), 'stale');
  const output = execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'sync:angular'], {
    cwd: library, encoding: 'utf8', env: { ...process.env, npm_config_registry: 'http://127.0.0.1:1', npm_config_offline: 'true' },
  });
  assert.match(output, /without npm install/);
  assert.match(output, /Shared peer: @angular\/forms/);
  assert.deepEqual(Object.keys(verifyAngularConsumer(showcase, version)), peers);
  await assert.rejects(lstat(join(showcase, '.angular', 'cache')), { code: 'ENOENT' });
  assert.equal(await readFile(join(showcase, 'package-lock.json'), 'utf8'), 'consumer lock unchanged');
});


test('current publication bytes match the Angular snapshot after synchronization', async t => {
  const { ui, app, files } = await snapshotFixture(t);
  await syncAngularSnapshot(ui, app, version, files);
  assert.equal(verifyAngularSnapshotContents(ui, app, files), files.length);
});
test('same-version rebuilds are detected even when peer and version checks pass', async t => {
  const { ui, app, files } = await snapshotFixture(t);
  await syncAngularSnapshot(ui, app, version, files);
  await writeFile(join(ui, 'dist-angular', 'angular.mjs'), 'export const fresh = 2;');
  assert.deepEqual(Object.keys(verifyAngularConsumer(app, version)), peers);
  assert.throws(() => verifyAngularSnapshotContents(ui, app, files), /angular.mjs: bytes differ/);
});
test('missing or replaced snapshot files fail with an actionable diagnostic', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  await syncAngularSnapshot(ui, app, version, files);
  await rm(join(installed, 'dist-angular', 'forms.mjs'));
  assert.throws(() => verifyAngularSnapshotContents(ui, app, files), /forms.mjs: ENOENT/);
  await mkdir(join(installed, 'dist-angular', 'forms.mjs'));
  assert.throws(() => verifyAngularSnapshotContents(ui, app, files), /forms.mjs: not a local regular file/);
});
test('snapshot comparison rejects unsafe inventories, linked files and duplicate paths', async t => {
  const { ui, app, installed, files } = await snapshotFixture(t);
  await syncAngularSnapshot(ui, app, version, files);
  assert.throws(() => verifyAngularSnapshotContents(ui, app, [...files, '../outside']), /Invalid packed file/);
  assert.throws(() => verifyAngularSnapshotContents(ui, app, [...files, files[0]]), /Invalid Angular snapshot inventory/);
  await rm(join(installed, 'dist-angular'), {recursive:true});
  await symlink(join(ui, 'dist-angular'), join(installed, 'dist-angular'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => verifyAngularSnapshotContents(ui, app, files), /not a local regular file/);
});
