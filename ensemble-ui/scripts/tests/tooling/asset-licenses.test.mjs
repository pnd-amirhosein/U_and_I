import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { inspectLicenses, inspectPackedLicenses, noticePaths } from '../../validation/audit-licenses.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const ledgerPath = 'scripts/validation/asset-licenses.json';
const font = 'src/fonts/HubotSans[slnt,wdth,wght].woff2';
const devFont = 'src/fonts/YekanBakhNoEn-VF.woff2';
const packedFont = 'dist/ensemble-ui/fonts/HubotSans[slnt,wdth,wght].woff2';
const icon = 'packages/icons/outline/academic-cap.svg';
function fixture(t, { packed = false, corruptFont = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'eui-licenses-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const paths = [ledgerPath, ...noticePaths];
  if (!packed) paths.push('packages/icons', 'package.json', 'package-lock.json');
  for (const path of paths) {
    mkdirSync(dirname(join(dir,path)), { recursive: true });
    cpSync(join(root,path), join(dir,path), { recursive: true });
  }
  // Construct the negative fixture directly. Reopening a freshly copied valid
  // font for mutation can fail on Windows (e.g. transient scanning/file locks).
  const fontsSource = join(root, 'src/fonts');
  const fontsTarget = join(dir, dirname(packed ? packedFont : font));
  mkdirSync(fontsTarget, { recursive: true });
  cpSync(fontsSource, fontsTarget, {
    recursive: true,
    filter: source => (!corruptFont || source !== join(fontsSource, basename(font))) && (!packed || source !== join(fontsSource, basename(devFont))),
  });
  if (corruptFont) writeFileSync(join(fontsTarget, basename(font)), 'changed', { flag: 'wx' });
  const edit = (path, fn) => { const file = join(dir,path); const value = JSON.parse(readFileSync(file,'utf8')); fn(value); writeFileSync(file,JSON.stringify(value)); };
  return { dir, edit };
}
test('all current library assets and notices are inventoried without claiming permission', () => {
  const report = inspectLicenses(root);
  assert.deepEqual(report.issues, []);
  assert.equal(report.integrityPassed, true);
  assert.equal(report.releaseReady, true);
  const devCount = existsSync(join(root,devFont)) ? 1 : 0;
  assert.equal(report.assetCount, 1261 + devCount);
  assert.deepEqual(Object.fromEntries(Object.entries(report.groups).map(([id,row])=>[id,row.count])), {'hubot-sans':1,'yekan-bakh':devCount,'heroicons-candidates':1228,'additional-icons':32});
  assert.equal(report.groups['hubot-sans'].license, 'OFL-1.1');
  assert.equal(report.groups['yekan-bakh'].status,'excluded');
  assert.ok(!report.blockers.some(row=>row.id==='yekan-bakh'));
  assert.deepEqual(report.blockers, []);
});
test('lockfile audit reports declared licenses and unknowns without inventing approvals', () => {
  const result = inspectLicenses(root).dependencyInventory;
  const lock = JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'));
  assert.equal(result.count, Object.keys(lock.packages).length-1);
  assert.equal(Object.values(result.licenseCounts).reduce((a,b)=>a+b,0),result.count);
  assert.ok(result.packages.some(row=>row.path==='node_modules/jalali-moment' && row.declaredLicense==='MIT'));
  assert.ok(result.missing.every(row=>row.declaredLicense===null));
});
test('modified font bytes, added artwork and removed artwork fail inventory integrity', t => {
  const {dir}=fixture(t, { corruptFont: true });
  writeFileSync(join(dir,'packages/icons/outline/unreviewed.svg'),'<svg/>');
  rmSync(join(dir,icon));
  const report=inspectLicenses(dir);
  assert.equal(report.integrityPassed,false);
  assert.ok(report.issues.includes(`Digest mismatch: ${font}`));
  assert.ok(report.issues.includes('Uninventoried asset: packages/icons/outline/unreviewed.svg'));
  assert.ok(report.issues.includes(`Stale asset record: ${icon}`));
});
test('text checkout line endings do not invalidate SVG or notice identity', t => {
  const {dir}=fixture(t);
  for(const path of [icon,...noticePaths]) writeFileSync(join(dir,path),readFileSync(join(dir,path),'utf8').replace(/\r?\n/g,'\r\n'));
  assert.deepEqual(inspectLicenses(dir).issues,[]);
});
test('missing, changed or unlisted notices fail integrity', t => {
  const {dir,edit}=fixture(t);
  rmSync(join(dir,noticePaths[1]));
  writeFileSync(join(dir,noticePaths[2]),'changed');
  edit('package.json',p=>{p.files=p.files.filter(x=>x!==noticePaths[0]);});
  const r=inspectLicenses(dir);
  assert.ok(r.issues.includes(`Missing or unreadable: ${noticePaths[1]}`));
  assert.ok(r.issues.includes(`Digest mismatch: ${noticePaths[2]}`));
  assert.ok(r.issues.includes(`Notice not explicitly allowlisted: ${noticePaths[0]}`));
});
test('missing reviews and removed publication protections cannot silently pass', t => {
  const {dir,edit}=fixture(t);
  edit(ledgerPath,l=>{delete l.releaseReviews['bundled-dependencies'];});
  edit('package.json',p=>{p.private=false;delete p.publishConfig;delete p.scripts.prepublishOnly;});
  const r=inspectLicenses(dir);
  assert.equal(r.integrityPassed,false);
  assert.ok(r.issues.includes('Missing review group: bundled-dependencies'));
  assert.ok(r.issues.includes('Missing publish lifecycle license guard'));
  assert.ok(r.issues.includes('Invalid producer publication identity'));
});
test('packed notices and canonical font bytes are mandatory; other standalone assets are rejected', t => {
  const {dir}=fixture(t, { packed: true });
  const packed=new Set([...noticePaths,packedFont]);
  assert.deepEqual(inspectPackedLicenses(dir,packed),[]);
  packed.delete(noticePaths[1]); packed.add('dist/collection/fonts/YekanBakhNoEn-VF.woff2');
  const invalid=fixture(t, { packed: true, corruptFont: true });
  const issues=inspectPackedLicenses(invalid.dir,packed);
  assert.ok(issues.includes(`Missing packed notice: ${noticePaths[1]}`));
  assert.ok(issues.includes(`Digest mismatch: ${packedFont}`));
  assert.ok(issues.includes('Unreviewed packed standalone asset: dist/collection/fonts/YekanBakhNoEn-VF.woff2'));
});
test('approved source inventory passes both audit and release mode', () => {
  const path=join(root,'scripts/validation/audit-licenses.mjs');
  for(const args of [[],['--release']]) {
    const result=spawnSync(process.execPath,[path,...args],{encoding:'utf8',maxBuffer:4*1024*1024});
    assert.equal(result.status,0,result.stderr);
    const report=JSON.parse(result.stdout);assert.equal(report.integrityPassed,true);assert.equal(report.releaseReady,true);
  }
});

test('the excluded group cannot be approved or reintroduced as a reviewed asset',t=>{
  const {dir,edit}=fixture(t);const path='src/fonts/YekanBakhNoEn-VF.woff2';
  rmSync(join(dir,path),{force:true});
  writeFileSync(join(dir,path),'fixture only');
  edit(ledgerPath,l=>{l.groups['yekan-bakh'].status='approved';l.assets[path]={group:'yekan-bakh',sha256:'a'.repeat(64)};});
  const r=inspectLicenses(dir);assert.equal(r.integrityPassed,false);assert.ok(r.issues.includes('Proprietary font must be excluded, not approved for distribution'));assert.ok(r.issues.includes('Invalid optional proprietary development asset policy'));
});

test('optional proprietary source may be absent but never becomes a packed font requirement',t=>{
  const {dir}=fixture(t);rmSync(join(dir,devFont),{force:true});
  assert.deepEqual(inspectLicenses(dir).issues,[]);
  const packed=fixture(t,{packed:true});
  assert.deepEqual(inspectPackedLicenses(packed.dir,new Set([...noticePaths,packedFont])),[]);
  writeFileSync(join(dir,devFont),'wrong bytes');
  assert.ok(inspectLicenses(dir).issues.includes(`Digest mismatch: ${devFont}`));
});


test('an approval status without named reviewer, date, scope and evidence cannot close a release review',t=>{
  const {dir,edit}=fixture(t);edit(ledgerPath,l=>{for(const r of Object.values(l.releaseReviews))r.status='approved';l.groups['heroicons-candidates'].status='approved';l.groups['additional-icons'].status='approved';for(const r of [...Object.values(l.releaseReviews),l.groups['heroicons-candidates'],l.groups['additional-icons']])delete r.approval;});
  const r=inspectLicenses(dir);assert.equal(r.integrityPassed,false);assert.equal(r.releaseReady,false);for(const id of ['heroicons-candidates','additional-icons','bundled-dependencies','source-and-demo-provenance'])assert.ok(r.issues.includes(`Missing structured approval evidence: ${id}`));
});

test('runtime dependency changes require a refreshed notice review',t=>{
 const {dir,edit}=fixture(t);
 edit('package-lock.json',l=>{l.packages['node_modules/tslib'].version='99.0.0';});
 const r=inspectLicenses(dir);
 assert.equal(r.releaseReady,false);
 assert.ok(r.blockers.some(b=>b.id==='runtime-dependency-review'));
});
