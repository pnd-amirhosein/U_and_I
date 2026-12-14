import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { collectPackageFiles } from '../../_shared/package-exports.mjs';

const original = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8'));

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'eui-exports-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const pkg = structuredClone(original);
  const targets = new Set();
  for (const entry of Object.values(pkg.exports)) {
    for (const target of typeof entry === 'string' ? [entry] : Object.values(entry)) {
      if (target.includes('*')) {
        for (const name of ['index', 'eui-button']) targets.add(target.replaceAll('*', name));
      } else targets.add(target);
    }
  }
  for (const field of ['main', 'module', 'types', 'collection', 'collection:main', 'unpkg']) targets.add(pkg[field]);
  for (const target of targets) {
    const file = join(root, target);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, 'fixture');
  }
  return { root, pkg };
}

test('accepts valid exports, aliases and legacy fields', async t => {
  const { root, pkg } = await fixture(t);
  const files = await collectPackageFiles(root, pkg);
  assert.ok(files.includes('dist/components/eui-button.d.ts'));
  assert.ok(files.includes('dist/components/eui-button.js'));
  assert.equal(files.length, new Set(files).size);
});

test('rejects a missing CommonJS entry', async t => {
  const { root, pkg } = await fixture(t);
  await rm(join(root, pkg.exports['./loader'].require));
  await assert.rejects(collectPackageFiles(root, pkg), /loader \(require\): missing/);
});

test('rejects an unpaired component declaration', async t => {
  const { root, pkg } = await fixture(t);
  await rm(join(root, 'dist/components/eui-button.d.ts'));
  await assert.rejects(collectPackageFiles(root, pkg), /eui-button: missing/);
});

test('rejects types after import', async t => {
  const { root, pkg } = await fixture(t);
  const { types, ...rest } = pkg.exports['./react'];
  pkg.exports['./react'] = { ...rest, types };
  await assert.rejects(collectPackageFiles(root, pkg), /types must be the first condition/);
});

test('rejects a removed public export', async t => {
  const { root, pkg } = await fixture(t);
  delete pkg.exports['./metadata'];
  await assert.rejects(collectPackageFiles(root, pkg), /Missing public export: \.\/metadata/);
});

test('rejects package targets outside the package', async t => {
  const { root, pkg } = await fixture(t);
  pkg.exports['./styles.css'] = './../outside.css';
  await assert.rejects(collectPackageFiles(root, pkg), /target must stay inside the package/);
});

test('rejects a missing React Forms entry', async t => {
  const { root, pkg } = await fixture(t);
  delete pkg.exports['./react/forms'];
  await assert.rejects(collectPackageFiles(root, pkg), /Missing public export: \.\/react\/forms/);
});

test('rejects a missing Vue Forms entry', async t => {
  const { root, pkg } = await fixture(t);
  delete pkg.exports['./vue/forms'];
  await assert.rejects(collectPackageFiles(root, pkg), /Missing public export: \.\/vue\/forms/);
});
