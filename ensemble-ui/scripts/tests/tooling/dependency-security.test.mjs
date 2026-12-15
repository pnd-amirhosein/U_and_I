import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectDependencies, parseAuditResult, auditCommand, projects } from '../../validation/audit-dependencies.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const policyPath='ensemble-ui/scripts/validation/dependency-policy.json';
const manifest='ensemble-ui/package.json', lock='ensemble-ui/package-lock.json';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'eui-dependencies-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const path of [...projects.flatMap(p=>[`${p}/package.json`,`${p}/package-lock.json`]),policyPath]) {mkdirSync(dirname(join(dir,path)),{recursive:true});cpSync(join(root,path),join(dir,path));}
  return {dir,edit:(path,fn)=>{const file=join(dir,path),d=read(file);fn(d);writeFileSync(file,JSON.stringify(d));}};
}
const emptyCounts={info:0,low:0,moderate:0,high:0,critical:0,total:0};
const result=(counts=emptyCounts,vulnerabilities={},status=0)=>({status,stdout:JSON.stringify({auditReportVersion:2,metadata:{vulnerabilities:counts},vulnerabilities})});
const online={online:true,npmCli:'/local/npm-cli.js',offline:false};
test('five source inventories preserve direct, dev, optional peer, link and lifecycle distinctions',()=>{
  const r=inspectDependencies(root);assert.equal(r.inventoryPassed,true);assert.equal(r.releaseReady,false);
  assert.deepEqual(r.projects.map(p=>p.project),projects);
  for(const p of r.projects){assert.equal(p.counts.lockEntries,Object.keys(read(join(root,p.project,'package-lock.json')).packages).length-1);assert.equal(p.counts.registryEntries,p.counts.devOnly+p.counts.nonDev);assert.equal(p.onlineAudit.status,'not-run');assert.match(p.lockSha256,/^[a-f0-9]{64}$/);}
  assert.ok(r.projects[0].direct.some(d=>d.name==='vue'&&d.optionalPeer));assert.ok(r.projects[0].lifecycle.some(d=>d.name==='puppeteer'));
});
test('selected public advisories identify the nested PostCSS and all four Vite locks',()=>{
  const r=inspectDependencies(root);assert.ok(r.findings.some(f=>f.id==='GHSA-7fh5-64p2-3v2j'&&f.path==='node_modules/@stencil/postcss/node_modules/postcss'));
  assert.deepEqual(r.findings.filter(f=>f.id==='GHSA-p4f5-76q4-ffq7').map(f=>f.project),projects.slice(1));
});
test('actual producer missing SRI and unreviewed install scripts remain visible',()=>{
  const r=inspectDependencies(root);assert.equal(r.findings.filter(f=>f.kind==='missing-or-invalid-integrity').length,3);assert.equal(r.findings.filter(f=>f.kind==='lifecycle-review').length,17);
});
test('removed obsolete Angular wrapper references and explicit loopback defaults are preserved',()=>{
  const r=inspectDependencies(root);assert.ok(!r.findings.some(f=>f.kind==='manifest-drift'||f.kind==='local-reference-review'));
  for(const p of projects.slice(1,3))assert.equal(read(join(root,p,'package.json')).scripts.start,'ng serve --host localhost');
  for(const p of projects.slice(3))assert.match(readFileSync(join(root,p,'vite.config.ts'),'utf8'),/host:\s*'localhost'/);
});
test('manifest header mismatch and removed publication guards fail inventory',t=>{
  const {dir,edit}=fixture(t);edit(manifest,p=>{p.version='0.0.999';delete p.scripts.prepublishOnly;});const r=inspectDependencies(dir);assert.equal(r.inventoryPassed,false);assert.equal(r.releaseReady,false);assert.equal(r.projects[0].issues.length,2);
});
test('manifest drift, malformed integrity and unexpected resolution are surfaced',t=>{
  const {dir,edit}=fixture(t);edit(manifest,p=>p.dependencies.foo='1.0.0');edit(lock,l=>{const row=l.packages['node_modules/tslib'];row.integrity='sha512-invalid';row.resolved='http://example.invalid/x.tgz';});
  const r=inspectDependencies(dir);for(const kind of ['manifest-drift','missing-or-invalid-integrity','resolution-review'])assert.ok(r.findings.some(f=>f.kind===kind&&(kind==='manifest-drift'||f.path==='node_modules/tslib')));
});
test('lifecycle approval must match exact path version integrity and evidence',t=>{
  const {dir,edit}=fixture(t);const row=inspectDependencies(dir).projects[0].lifecycle[0];edit(policyPath,p=>p.lifecycleApprovals['ensemble-ui']=[{...row,evidence:'reviewed fixture'}]);assert.ok(!inspectDependencies(dir).findings.some(f=>f.kind==='lifecycle-review'&&f.project==='ensemble-ui'&&f.path===row.path));edit(lock,l=>l.packages[row.path].version='99.0.0');assert.ok(inspectDependencies(dir).findings.some(f=>f.kind==='lifecycle-review'&&f.path===row.path));
});
test('online command is read-only lockfile audit with all dependency classes and no shell',()=>{
  const args=auditCommand('C:\\npm\\npm-cli.js');assert.deepEqual(args.slice(1,5),['audit','--json','--package-lock-only','--ignore-scripts']);for(const key of ['dev','optional','peer'])assert.ok(args.includes(`--include=${key}`));for(const flag of ['--offline=false','--prefer-offline=false','--prefer-online=true'])assert.ok(args.includes(flag));assert.throws(()=>auditCommand('npm.cmd'));
});
test('valid npm audit findings never become a clean result',()=>{
  assert.equal(parseAuditResult(result()).status,'clean');const counts={...emptyCounts,high:1,total:1};const vulnerabilities={foo:{severity:'high',nodes:['node_modules/foo'],via:['bar']}};assert.equal(parseAuditResult(result(counts,vulnerabilities,1)).status,'findings');assert.equal(parseAuditResult(result(counts,vulnerabilities,0)).status,'findings');
});
test('malformed, inconsistent, registry error and failed-process reports fail closed',()=>{
  for(const bad of [{status:0,stdout:'{}'},{status:1,stdout:'{"error":{"code":"EAI_AGAIN"}}'},result({...emptyCounts,total:1}),result(emptyCounts,{},1),{...result(),error:{code:'ETIMEDOUT'}},{...result(),signal:'SIGTERM'},result({...emptyCounts,high:1,total:1},{foo:{severity:'low',nodes:[],via:[]}},1)])assert.equal(parseAuditResult(bad).status,'unavailable');
});
test('online evidence is collected separately for every lock and cannot override unresolved reviews',()=>{
  const seen=[];const r=inspectDependencies(root,{...online,run:(exe,args,opts)=>{assert.equal(exe,process.execPath);assert.equal(opts.shell,false);seen.push(opts.cwd);return result();}});assert.equal(seen.length,5);assert.ok(r.projects.every(p=>p.onlineAudit.status==='clean'));assert.equal(r.releaseReady,false);
  const unavailable=inspectDependencies(root,{...online,offline:true,run:()=>{assert.fail('Offline configuration must not run npm audit');}});assert.ok(unavailable.projects.every(p=>p.onlineAudit.status==='unavailable'&&/Offline/.test(p.onlineAudit.reason)));assert.equal(unavailable.releaseReady,false);
});
test('changed inputs during an online audit invalidate the report',t=>{
  const {dir,edit}=fixture(t);let first=true;const r=inspectDependencies(dir,{...online,run:()=>{if(first){first=false;edit(lock,l=>l.testChanged=true);}return result();}});assert.equal(r.inventoryPassed,false);assert.ok(r.projects[0].issues.includes('Inputs changed during audit'));
});
