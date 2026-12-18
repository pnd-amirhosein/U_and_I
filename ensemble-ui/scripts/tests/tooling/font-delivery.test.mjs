import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { verifyFontDelivery } from '../../_shared/font-delivery.mjs';
import { existsSync, readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));
const name = 'Example[weight].woff2';
const canonical = `dist/ensemble-ui/fonts/${name}`;
const duplicate = `dist/collection/fonts/${name}`;
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'eui-fonts-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const write = async (path, data) => {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), data);
  };
  for (const path of [`src/fonts/${name}`, canonical, duplicate]) await write(path, 'fixture-font');
  await write('dist/collection/index.js', 'export {};');
  await write('dist/ensemble-ui/ensemble-ui.css', `@font-face{src:url("./fonts/${name}")}`);
  const packed = new Set([canonical, 'dist/collection/index.js', 'dist/ensemble-ui/ensemble-ui.css']);
  return { root, write, packed };
}

test('npm pack excludes collection WOFF2 copies but preserves canonical assets and collection entry', async t => {
  const { root, write } = await fixture(t);
  await write('dist/collection/fonts/notice.txt', 'preserve non-font assets');
  await write('dist/ensemble-ui/fonts/YekanBakhNoEn-VF.woff2', 'negative fixture only');
  await write('dist/esm/yekan-extra.woff2', 'negative fixture only');
  await write('package.json', JSON.stringify({ name: 'eui-font-fixture', version: '1.0.0', files: pkg.files }));
  const npm = process.env.npm_execpath;
  assert.ok(npm, 'Run via npm run test:tooling');
  const [pack] = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--dry-run', '--offline', '--ignore-scripts', '--json'], { cwd: root, encoding: 'utf8' }));
  const packed = new Set(pack.files.map(file => file.path));
  assert.ok(packed.has(canonical));
  assert.ok(packed.has('dist/collection/index.js'));
  assert.ok(packed.has('dist/collection/fonts/notice.txt'));
  assert.ok(!packed.has(duplicate));
  assert.ok(!packed.has('dist/ensemble-ui/fonts/YekanBakhNoEn-VF.woff2'));
  assert.ok(!packed.has('dist/esm/yekan-extra.woff2'));
  assert.deepEqual(await verifyFontDelivery(root, packed), { canonicalCount: 1, duplicateCount: 1, duplicateBytes: 12 });
});

test('font delivery refuses missing or altered canonical assets', async t => {
  const { root, write, packed } = await fixture(t);
  packed.delete(canonical);
  await assert.rejects(verifyFontDelivery(root, packed), /Missing canonical font/);
  packed.add(canonical);
  await write(canonical, 'different');
  await assert.rejects(verifyFontDelivery(root, packed), /Canonical font differs/);
});

test('font delivery refuses unique collection fonts and nonidentical duplicates', async t => {
  const { root, write, packed } = await fixture(t);
  await write(duplicate, 'different');
  await assert.rejects(verifyFontDelivery(root, packed), /Collection font differs/);
  await write(duplicate, 'fixture-font');
  await write('dist/collection/fonts/other.woff2', 'unique');
  await assert.rejects(verifyFontDelivery(root, packed), /Unrecognized collection font/);
});

test('font delivery refuses collection references and leaked duplicates', async t => {
  const { root, write, packed } = await fixture(t);
  await write('dist/collection/index.js', `const font = "./fonts/${name}";`);
  await assert.rejects(verifyFontDelivery(root, packed), /Collection output references font/);
  await write('dist/collection/index.js', 'export {};');
  packed.add(duplicate);
  await assert.rejects(verifyFontDelivery(root, packed), /Redundant collection font/);
});

test('font delivery accepts builds that no longer generate collection copies', async t => {
  const { root, packed } = await fixture(t);
  await rm(join(root, 'dist/collection/fonts'), { recursive: true });
  assert.deepEqual(await verifyFontDelivery(root, packed), { canonicalCount: 1, duplicateCount: 0, duplicateBytes: 0 });
});

test('optional private source does not become a canonical delivery requirement',async t=>{
  const {root,write,packed}=await fixture(t);
  await write('src/fonts/YekanBakhNoEn-VF.woff2','local-only fixture');
  assert.equal((await verifyFontDelivery(root,packed)).canonicalCount,1);
  await write('dist/collection/fonts/YekanBakhNoEn-VF.woff2','local-only fixture');
  await assert.rejects(verifyFontDelivery(root,packed),/Unrecognized collection font/);
});

test('private showcase preparation rejects missing or changed source and never writes producer output', async t => {
  const {root,write}=await fixture(t);
  const {prepareLocalFont}=await import('../../dev/prepare-local-font.mjs');
  assert.throws(()=>prepareLocalFont(root));
  await write('src/fonts/YekanBakhNoEn-VF.woff2','not the reviewed font');
  await write('src/yekan-bakh.dev.css','/* This set of fonts are used in this project under the license: test-only */\n@font-face{src:url("./fonts/YekanBakhNoEn-VF.woff2")}');
  assert.throws(()=>prepareLocalFont(root),/differs from the inventoried version/);
});
test('local showcase loader is explicitly loopback and query gated; no default private font request',()=>{
  const repo=new URL('../../../../',import.meta.url);
  for(const path of ['ensemble-angular/src/index.html','ensemble-angular-web/src/index.html','ensemble-react/index.html','ensemble-vue/index.html']){
    if(!existsSync(new URL(path.split('/')[0]+'/',repo)))continue;
    const html=readFileSync(new URL(path,repo),'utf8');
    assert.match(html,/\['localhost', '127\.0\.0\.1', '\[::1\]'\]\.includes\(location\.hostname\)/);
    assert.match(html,/get\('euiDevFont'\) === '1'/);
    assert.match(html,/link\.href = '\/eui-dev-fonts\/font\.css'/);
  }
});
