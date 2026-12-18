import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync, realpathSync as realPath } from 'node:fs';
import { tmpdir } from 'node:os';
import { digest } from '../../qa/quality/quality-provenance.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectDependencies, parseAuditResult, auditCommand, projects, inspectViteRolldown } from '../../validation/audit-dependencies.mjs';
import { proposedManifest, resolutionArgs, validateIntegrityMetadata, lockChanges, directDrift, makePlan, resolveCandidate, targetIssues, publishedTargets, waveTwoTargets, refreshFrameworkSeed, refreshScopedSeed, retrySeed, waveThreeTargets, refreshThirdSeed, linkedProducerIssues, waveFourTargets, majorMigrationIssues, deferredMajorFinding } from '../../validation/security-remediation.mjs';
import {reviewTrial,prepareTrial,trialInstallArgs} from '../../validation/security-trial.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const policyPath='ensemble-ui/scripts/validation/dependency-policy.json';
const manifest='ensemble-ui/package.json', lock='ensemble-ui/package-lock.json';
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const checkedProjects=projects.filter(p=>existsSync(join(root,p)));
const completeWorkspace=checkedProjects.length===projects.length;
const fullWorkspaceOnly={skip:completeWorkspace?false:'Requires all five historical workspace lockfiles'};
function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'eui-dependencies-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const path of [...checkedProjects.flatMap(p=>[`${p}/package.json`,`${p}/package-lock.json`]),policyPath]) {mkdirSync(dirname(join(dir,path)),{recursive:true});cpSync(join(root,path),join(dir,path));}
  return {dir,edit:(path,fn)=>{const file=join(dir,path),d=read(file);fn(d);writeFileSync(file,JSON.stringify(d));}};
}
const emptyCounts={info:0,low:0,moderate:0,high:0,critical:0,total:0};
const result=(counts=emptyCounts,vulnerabilities={},status=0)=>({status,stdout:JSON.stringify({auditReportVersion:2,metadata:{vulnerabilities:counts},vulnerabilities})});
const online={online:true,npmCli:'/local/npm-cli.js',offline:false};
test('five source inventories preserve direct, dev, optional peer, link and lifecycle distinctions',()=>{
  const r=inspectDependencies(root);assert.equal(r.inventoryPassed,true);assert.equal(r.releaseReady,false);
  assert.deepEqual(r.projects.map(p=>p.project),checkedProjects);
  for(const p of r.projects){assert.equal(p.counts.lockEntries,Object.keys(read(join(root,p.project,'package-lock.json')).packages).length-1);assert.equal(p.counts.registryEntries,p.counts.devOnly+p.counts.nonDev);assert.equal(p.onlineAudit.status,'not-run');assert.match(p.lockSha256,/^[a-f0-9]{64}$/);}
  assert.ok(r.projects[0].direct.some(d=>d.name==='vue'&&d.optionalPeer));assert.ok(r.projects[0].lifecycle.some(d=>d.name==='puppeteer'));
});
test('selected public advisories identify the nested PostCSS and all four Vite locks',fullWorkspaceOnly,t=>{
  const {dir,edit}=fixture(t);
  edit(lock,l=>{l.packages['node_modules/@stencil/postcss/node_modules/postcss']={...l.packages['node_modules/postcss'],version:'8.3.11'};});
  for(const p of projects.slice(1))edit(`${p}/package-lock.json`,l=>{l.packages['node_modules/vite'].version=p.startsWith('ensemble-angular')?'7.1.11':'8.2.1';});
  const r=inspectDependencies(dir);assert.ok(r.findings.some(f=>f.id==='GHSA-7fh5-64p2-3v2j'&&f.path==='node_modules/@stencil/postcss/node_modules/postcss'));
  assert.deepEqual(r.findings.filter(f=>f.id==='GHSA-p4f5-76q4-ffq7').map(f=>f.project),projects.slice(1));
});
test('missing SRI and unreviewed install scripts remain visible',t=>{
  const {dir,edit}=fixture(t);edit(lock,l=>{delete l.packages['node_modules/tslib'].integrity;l.packages['node_modules/tslib'].hasInstallScript=true;});
  const r=inspectDependencies(dir);assert.ok(r.findings.some(f=>f.kind==='missing-or-invalid-integrity'&&f.path==='node_modules/tslib'));assert.ok(r.findings.some(f=>f.kind==='lifecycle-review'&&f.path==='node_modules/tslib'));
  for(const p of r.projects)assert.equal(p.findings.filter(f=>f.kind==='lifecycle-review').length,p.lifecycle.length);
});
test('removed obsolete Angular wrapper references and explicit loopback defaults are preserved',()=>{
  const r=inspectDependencies(root);assert.ok(!r.findings.some(f=>f.kind==='manifest-drift'||f.kind==='local-reference-review'));
  for(const p of checkedProjects.filter(p=>p.startsWith('ensemble-angular')))assert.equal(read(join(root,p,'package.json')).scripts.start,'ng serve --host localhost');
  for(const p of checkedProjects.filter(p=>p==='ensemble-react'||p==='ensemble-vue'))assert.match(readFileSync(join(root,p,'vite.config.ts'),'utf8'),/host:\s*'localhost'/);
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
  const seen=[];const r=inspectDependencies(root,{...online,run:(exe,args,opts)=>{assert.equal(exe,process.execPath);assert.equal(opts.shell,false);seen.push(opts.cwd);return result();}});assert.equal(seen.length,checkedProjects.length);assert.ok(r.projects.every(p=>p.onlineAudit.status==='clean'));assert.equal(r.releaseReady,false);
  const unavailable=inspectDependencies(root,{...online,offline:true,run:()=>{assert.fail('Offline configuration must not run npm audit');}});assert.ok(unavailable.projects.every(p=>p.onlineAudit.status==='unavailable'&&/Offline/.test(p.onlineAudit.reason)));assert.equal(unavailable.releaseReady,false);
});
test('changed inputs during an online audit invalidate the report',t=>{
  const {dir,edit}=fixture(t);let first=true;const r=inspectDependencies(dir,{...online,run:()=>{if(first){first=false;edit(lock,l=>l.testChanged=true);}return result();}});assert.equal(r.inventoryPassed,false);assert.ok(r.projects[0].issues.includes('Inputs changed during audit'));
});


test('remediation targets preserve producer APIs and existing unrelated manifest fields',()=>{
 for(const project of checkedProjects){const pkg=read(join(root,project,'package.json')),next=proposedManifest(pkg,project);assert.deepEqual(next.dependencies,pkg.dependencies);assert.deepEqual(next.scripts,pkg.scripts);assert.deepEqual(next.peerDependencies,pkg.peerDependencies);assert.equal(next.private,pkg.private);}
 assert.throws(()=>proposedManifest({overrides:{vite:'0.0.0'}},'ensemble-angular'),/manual review/);
});
test('resolution only uses registry-backed lockfile-only npm with lifecycle and forced resolution disabled',()=>{
 const args=resolutionArgs('/local/npm-cli.js');for(const flag of ['--package-lock-only','--ignore-scripts','--strict-peer-deps','--force=false','--legacy-peer-deps=false','--registry=https://registry.npmjs.org/','--replace-registry-host=never','--loglevel=notice'])assert.ok(args.includes(flag));assert.throws(()=>resolutionArgs('npm'));
});
test('registry integrity repair requires exact version, tarball identity and SHA-512',()=>{
 const row={version:'20.3.30',resolved:'https://registry.npmjs.org/@angular/common/-/common-20.3.30.tgz'},hash='sha512-'+ 'A'.repeat(86)+'==',meta={version:row.version,dist:{tarball:row.resolved,integrity:hash}};
 assert.equal(validateIntegrityMetadata(row,meta),hash);assert.throws(()=>validateIntegrityMetadata(row,{...meta,version:'20.3.31'}));assert.throws(()=>validateIntegrityMetadata(row,{...meta,dist:{...meta.dist,tarball:'https://example.invalid/x'}}));assert.throws(()=>validateIntegrityMetadata(row,{...meta,dist:{...meta.dist,integrity:'invalid'}}));
});
test('patched Vite 8 requires the corresponding Rolldown and native binding versions',()=>{
 const rows={'node_modules/vite':{version:'8.2.6'},'node_modules/rolldown':{version:'1.2.18',optionalDependencies:{'@rolldown/binding-darwin-arm64':'1.2.18'}},'node_modules/@rolldown/binding-darwin-arm64':{version:'1.2.18'}};
 assert.deepEqual(inspectViteRolldown(rows),[]);rows['node_modules/rolldown'].version='1.2.17';assert.equal(inspectViteRolldown(rows)[0].kind,'vite-rolldown-review');rows['node_modules/rolldown'].version='1.2.18';rows['node_modules/@rolldown/binding-darwin-arm64'].version='1.2.17';assert.equal(inspectViteRolldown(rows)[0].kind,'vite-rolldown-binding-review');delete rows['node_modules/@rolldown/binding-darwin-arm64'];assert.equal(inspectViteRolldown(rows)[0].kind,'vite-rolldown-binding-review');
});
test('lock diff records additions, deletions and edits and direct drift rejects unrelated package upgrades',()=>{
 const before={packages:{'node_modules/foo':{version:'1.0.0'},'node_modules/old':{version:'1.0.0'}}},after={packages:{'node_modules/foo':{version:'2.0.0'},'node_modules/new':{version:'1.0.0'}}};
 assert.equal(lockChanges(before,after).length,3);assert.deepEqual(directDrift(before,after,{dependencies:{foo:'^1.0.0'}},'ensemble-ui'),[{name:'foo',before:'1.0.0',after:'2.0.0'}]);
});
test('remediation plan records unresolved findings and installed lifecycle evidence without approval or source mutation',fullWorkspaceOnly,()=>{
 const r=makePlan(root);assert.equal(r.releaseReady,false);assert.equal(r.lifecycle.length,inspectDependencies(root).projects.reduce((n,p)=>n+p.lifecycle.length,0));assert.equal(r.sourceFingerprint.files,11);assert.deepEqual(makePlan(root).sourceFingerprint,r.sourceFingerprint);
});
test('failed online resolution leaves original source unchanged and writes failed external report',fullWorkspaceOnly,t=>{
 const {dir}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-remediation-output-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));const out=join(parent,'candidate'),before=makePlan(dir).sourceFingerprint;
 let calls=0;const r=resolveCandidate(dir,out,{npmCli:'/local/npm-cli.js',run:(exe,args,opts)=>{calls++;assert.ok(opts.cwd.startsWith(realPath(parent)));assert.equal(opts.shell,false);assert.ok(args.includes('--ignore-scripts'));return {status:1,stdout:'',stderr:'registry unavailable'};}});
 assert.equal(calls,1);assert.equal(r.resolutionPassed,false);assert.equal(read(join(out,'security-resolution-report.json')).resolutionPassed,false);assert.deepEqual(makePlan(dir).sourceFingerprint,before);assert.throws(()=>resolveCandidate(dir,join(dir,'inside'),{npmCli:'/local/npm-cli.js'}));assert.throws(()=>resolveCandidate(dir,out,{npmCli:'/local/npm-cli.js'}));
});
test('target check rejects unchanged vulnerable or missing resolutions even when no registry advisory is supplied',fullWorkspaceOnly,()=>{
 const r={projects:[{project:'ensemble-react',entries:[{name:'vite',version:'8.2.0',path:'node_modules/vite'}]}]};assert.equal(targetIssues(r).length,2);r.projects[0].entries[0].version='8.2.6';r.projects[0].entries.push({name:'rolldown',version:'1.2.18',path:'node_modules/rolldown'});assert.deepEqual(targetIssues(r),[]);
});

test('isolated resolver accepts synthetic target locks only after all five independent audits and keeps source bytes intact',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-remediation-success-'));
 // Isolate the original first-wave policy for this synthetic orchestration test.
 edit(policyPath,p=>{p.advisories=p.advisories.filter(a=>['vite','postcss'].includes(a.name));});t.after(()=>rmSync(parent,{recursive:true,force:true}));const out=join(parent,'candidate'),before=makePlan(dir).sourceFingerprint;
 let audits=0,installs=0,queries=0;const r=resolveCandidate(dir,out,{npmCli:'/local/npm-cli.js',run:(exe,args,opts)=>{
  const project=opts.cwd.split(/[/\\]/).at(-1);assert.ok(args.includes('--ignore-scripts'));
  if(args[1]==='view'){
   queries++;const spec=args[2],i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);const row=read(join(dir,project,'package-lock.json')).packages[`node_modules/${name}`];const tarball=publishedTargets().includes(spec)?`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`:row.resolved;assert.ok(args.includes('--loglevel=notice'));return {status:0,stdout:JSON.stringify({version,dist:{tarball,integrity:'sha512-'+'A'.repeat(86)+'=='}})};
  }
  if(args[1]==='audit'){audits++;return result();}
  assert.equal(args[1],'install');installs++;const file=join(opts.cwd,'package-lock.json'),l=read(file),p=read(join(opts.cwd,'package.json'));
  // Synthetic rows only: exercise orchestration, not npm's resolution algorithm.
  for(const [path,row] of Object.entries(l.packages)){
   const name=path.split('node_modules/').at(-1);
   if(name==='postcss'&&(project==='ensemble-ui'||project.startsWith('ensemble-angular')))row.version='8.5.26';
   if(name==='vite')row.version=project.startsWith('ensemble-angular')?'7.3.8':'8.2.6';
   if(name==='rolldown'){row.version='1.2.18';for(const n of Object.keys(row.optionalDependencies??{}))if(n.startsWith('@rolldown/binding-'))row.optionalDependencies[n]='1.2.18';}
   if(name.startsWith('@rolldown/binding-'))row.version='1.2.18';
  }
  l.packages[''].devDependencies=p.devDependencies;writeFileSync(file,JSON.stringify(l));return {status:0,stdout:'synthetic fixture only'};
 }});
 assert.equal(r.resolutionPassed,true,r.error);assert.equal(r.onlineAuditPassed,true);assert.equal(r.releaseReady,false);assert.equal(installs,5);assert.equal(audits,5);assert.equal(queries,publishedTargets().length+makePlan(dir).findings.filter(f=>f.kind==='missing-or-invalid-integrity').length);const report=read(join(out,'security-resolution-report.json'));assert.ok(report.candidateFindings.every(f=>f.kind==='lifecycle-review'));assert.deepEqual(report.directDrift,[]);assert.deepEqual(makePlan(dir).sourceFingerprint,before);
});

test('published remediation pins are checked before any lockfile resolution and wrong registry metadata fails closed',fullWorkspaceOnly,t=>{
 const {dir}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-target-preflight-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));
 assert.deepEqual(publishedTargets(),['postcss@8.5.26','rolldown@1.2.18','vite@7.3.8','vite@8.2.6']);
 for(const project of ['ensemble-react','ensemble-vue']){const p=proposedManifest(read(join(dir,project,'package.json')),project);assert.equal(p.devDependencies.vite,'8.2.6');assert.equal(p.overrides.vite.rolldown,'1.2.18');}
 let calls=0;const out=join(parent,'candidate'),before=makePlan(dir).sourceFingerprint;
 const r=resolveCandidate(dir,out,{npmCli:'/local/npm-cli.js',run:(exe,args)=>{calls++;assert.equal(args[1],'view');assert.ok(args.includes('--loglevel=notice'));return {status:0,stdout:JSON.stringify({version:'0.0.0',dist:{}})};}});
 assert.equal(calls,1);assert.equal(r.resolutionPassed,false);assert.match(r.error,/Registry version mismatch/);assert.deepEqual(makePlan(dir).sourceFingerprint,before);
});


test('first-wave resolved inputs retain targeted fixes, integrity and native binding consistency',fullWorkspaceOnly,()=>{
 const r=inspectDependencies(root);assert.equal(r.inventoryPassed,true);assert.deepEqual(targetIssues(r),[]);
 assert.ok(!r.findings.some(f=>['missing-or-invalid-integrity','vite-rolldown-review','vite-rolldown-binding-review','resolution-review','manifest-drift'].includes(f.kind)));
 assert.ok(!r.findings.some(f=>f.kind==='advisory'&&['vite','postcss'].includes(f.name)));
 assert.equal(r.releaseReady,false);
});

test('new critical advisory boundaries and successor cross-spawn advisory remain visible',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);
 edit(lock,l=>{for(const [name,version] of Object.entries({'cross-spawn':'7.0.6','piscina':'5.1.3','proxy-addr':'2.0.7','tar':'7.5.1'}))l.packages[`node_modules/${name}`]={...l.packages['node_modules/tslib'],version};});
 const critical=inspectDependencies(dir).findings.filter(f=>f.project==='ensemble-ui'&&f.severity==='critical');
 for(const name of ['cross-spawn','piscina','proxy-addr','tar'])assert.ok(critical.some(f=>f.name===name));
 edit(lock,l=>{for(const [name,version] of Object.entries({'cross-spawn':'7.1.0','piscina':'5.3.2','proxy-addr':'2.0.8','tar':'7.5.19'}))l.packages[`node_modules/${name}`].version=version;});
 const originalIds=['GHSA-ghv9-86vm-4v8m','GHSA-m6qr-m48x-3xhh','GHSA-w3gc-668g-rf8f','GHSA-67c8-pqhq-4rmx','GHSA-jqcg-44mw-7w3h','GHSA-23hp-3jrh-7fpw'];
 const r=inspectDependencies(dir).findings.filter(f=>f.project==='ensemble-ui'&&originalIds.includes(f.id));
 assert.deepEqual(r.map(f=>f.id),['GHSA-w3gc-668g-rf8f']);
 edit(lock,l=>{l.packages['node_modules/cross-spawn'].version='7.1.1';});
 assert.ok(!inspectDependencies(dir).findings.some(f=>f.project==='ensemble-ui'&&originalIds.includes(f.id)));
});

test('online audit allows bounded additional time but never accepts a timeout',fullWorkspaceOnly,()=>{
 const r=inspectDependencies(root,{...online,run:(exe,args,opts)=>{assert.equal(opts.timeout,120000);assert.ok(args.includes('--fetch-timeout=30000'));assert.ok(args.includes('--loglevel=notice'));return {status:null,stdout:'',error:{code:'ETIMEDOUT'}};}});
 assert.ok(r.projects.every(p=>p.onlineAudit.status==='unavailable'&&p.onlineAudit.reason==='ETIMEDOUT'));assert.equal(r.releaseReady,false);
});


test('wave two preserves public producer dependencies and all existing overrides while aligning Angular and Vue',fullWorkspaceOnly,()=>{
 for(const project of projects){
  const pkg=read(join(root,project,'package.json')),next=proposedManifest(pkg,project,2);
  for(const key of ['scripts','peerDependencies','peerDependenciesMeta','exports','files','private'])assert.deepEqual(next[key],pkg[key]);
  for(const [name,value] of Object.entries(pkg.overrides??{}))assert.deepEqual(next.overrides[name],value);
  assert.ok(!Object.keys(next.overrides??{}).some(n=>!Object.hasOwn(pkg.overrides??{},n)&&(n==='tar'||n.startsWith('tar@'))));
  if(project==='ensemble-ui')assert.deepEqual(next.dependencies,pkg.dependencies);
  if(project.startsWith('ensemble-angular')){assert.equal(next.dependencies['@angular/core'],'20.3.34');assert.equal(next.devDependencies['@angular/build'],'20.3.43');assert.equal(next.devDependencies['@angular/compiler-cli'],'20.3.34');}
  if(project==='ensemble-vue')assert.equal(next.dependencies.vue,'3.5.42');
 }
 assert.ok(publishedTargets(2).includes('cross-spawn@7.1.1'));assert.ok(!publishedTargets(2).some(p=>p.startsWith('cross-spawn@7@')));
 assert.equal(makePlan(root,2).wave,2);assert.equal(makePlan(root,2).releaseReady,false);
});
test('wave two detects unresolved scoped transitive pins and missing aligned direct versions',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);
 edit(lock,l=>{l.packages['node_modules/cross-spawn']={...read(join(dir,'ensemble-angular/package-lock.json')).packages['node_modules/cross-spawn'],version:'7.0.6'};});
 edit('ensemble-angular/package-lock.json',l=>{l.packages['node_modules/@angular/core'].version='20.3.7';});
 edit('ensemble-vue/package-lock.json',l=>{l.packages['node_modules/vue'].version='3.5.41';});
 const inventory=inspectDependencies(dir);const issues=targetIssues(inventory,2);
 assert.ok(issues.some(i=>i.project==='ensemble-ui'&&i.name==='cross-spawn'));
 assert.ok(issues.some(i=>i.project==='ensemble-angular'&&i.name==='@angular/core'));
 const row=inventory.projects.find(p=>p.project==='ensemble-vue');
 assert.ok(issues.some(i=>i.project===row.project&&i.name==='vue'));
 assert.deepEqual(targetIssues(inventory,1),[]);
});
test('wave two does not accept a missing target or unrelated direct drift',fullWorkspaceOnly,()=>{
 const p=read(join(root,'ensemble-angular','package.json')),before=read(join(root,'ensemble-angular','package-lock.json')),after=structuredClone(before);
 after.packages['node_modules/@angular/core'].version='20.3.34';
 after.packages['node_modules/typescript'].version='9.0.0';
 const drift=directDrift(before,after,proposedManifest(p,'ensemble-angular',2),'ensemble-angular',2);
 assert.ok(drift.some(d=>d.name==='typescript'));assert.ok(!drift.some(d=>d.name==='@angular/core'));
});
test('wave two retains tar 8 migration blockers and flags the new source-map-js and Vue advisory ranges',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);
 edit(lock,l=>{l.packages['node_modules/@angular/common'].version='20.3.30';l.packages['node_modules/source-map-js'].version='1.2.1';});
 edit('ensemble-vue/package-lock.json',l=>{l.packages['node_modules/vue'].version='3.5.41';l.packages['node_modules/@vue/server-renderer'].version='3.5.41';});
 const inv=inspectDependencies(dir);assert.equal(inv.releaseReady,false);
 for(const id of ['GHSA-7c32-79xj-j3jp','GHSA-68fv-2mgg-jv7q','GHSA-g2v6-rqmx-r4w6','GHSA-jfgx-762w-99vr'])assert.ok(inv.findings.some(f=>f.id===id),id);
});

test('wave two collects all five audits even with deferred tar findings, never authorizes release',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-wave2-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));
 // Synthetic stale cohort and tar inputs keep the regression meaningful after adoption.
 for(const project of projects.slice(0,3))edit(`${project}/package-lock.json`,l=>{l.packages['node_modules/@angular/core'].version='20.3.30';});
 edit('ensemble-vue/package-lock.json',l=>{l.packages['node_modules/vue'].version='3.5.41';l.packages['node_modules/@vue/server-renderer'].version='3.5.41';});
 edit('ensemble-angular/package-lock.json',l=>{l.packages['node_modules/tar'].version='6.2.1';});
 const out=join(parent,'candidate'),before=makePlan(dir,2).sourceFingerprint;
 let audits=0,installs=0;
 const r=resolveCandidate(dir,out,{wave:2,npmCli:'/local/npm-cli.js',run:(exe,args,opts)=>{
  const project=opts.cwd.split(/[/\\]/).at(-1);
  assert.ok(args.includes('--ignore-scripts'));
  if(args[1]==='view'){
   const spec=args[2],i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);
   return {status:0,stdout:JSON.stringify({version,dist:{tarball:`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`,integrity:'sha512-'+'A'.repeat(86)+'=='}})};
  }
  if(args[1]==='audit'){audits++;return result();}
  assert.equal(args[1],'install');installs++;
  const file=join(opts.cwd,'package-lock.json'),l=read(file),p=read(join(opts.cwd,'package.json')),target=waveTwoTargets[project];
  const old=read(join(dir,project,'package-lock.json')),refresh=refreshFrameworkSeed(old,project,2);
  assert.deepEqual(l,refresh.seed);
  // Synthetic replacements model npm recreating the evicted entries.
  for(const {path} of refresh.removed)l.packages[path]=structuredClone(old.packages[path]);
  for(const [path,row] of Object.entries(l.packages)){
   const name=path.split('node_modules/').at(-1),major=row.version?.split('.')[0];
   const pin=target.overrides?.[`${name}@${major}`];if(pin)row.version=pin;
   if(path===`node_modules/${name}`){const direct=target.dependencies?.[name]??target.devDependencies?.[name];if(direct)row.version=direct;}
   if(project==='ensemble-vue'&&name==='@vue/server-renderer')row.version='3.5.42';
  }
  for(const field of ['dependencies','devDependencies'])l.packages[''][field]=p[field];
  writeFileSync(file,JSON.stringify(l));return {status:0,stdout:'synthetic only'};
 }});
 assert.equal(r.resolutionPassed,true,r.error);assert.equal(r.onlineAuditPassed,true);assert.equal(r.releaseReady,false);
 assert.equal(installs,5);assert.equal(audits,5);
 const report=read(join(out,'security-resolution-report.json'));
 assert.ok(report.candidateFindings.some(f=>f.name==='tar'&&f.severity==='critical'));
 assert.equal(report.blockingFindings.length,0);assert.deepEqual(report.directDrift,[]);
 assert.deepEqual(report.seedRefreshes.map(r=>r.project),['ensemble-ui','ensemble-angular','ensemble-angular-web','ensemble-vue']);
 assert.deepEqual(makePlan(dir,2).sourceFingerprint,before);
 // Reproduce the successful npm resolution with two stale scoped occurrences.
 // Only the two affected showcase locks should need a second npm resolution.
 for(const project of projects.slice(1,3)){
  const file=join(out,project,'package-lock.json'),l=read(file);
  l.packages['node_modules/source-map-js'].version='1.2.1';
  writeFileSync(file,JSON.stringify(l));
  report.onlineAudit.find(a=>a.project===project).lockSha256=digest(readFileSync(file));
 }
 writeFileSync(join(out,'security-resolution-report.json'),JSON.stringify(report));
 const prior=retrySeed(dir,out),next=join(parent,'retry');
 assert.deepEqual(prior.affected,projects.slice(1,3));
 const file=join(out,'ensemble-react/package-lock.json'),saved=readFileSync(file);
 writeFileSync(file,Buffer.concat([saved,Buffer.from(' ')]));
 assert.throws(()=>retrySeed(dir,out),/Retry fingerprint mismatch/);writeFileSync(file,saved);
 const calls=[];
 const retried=resolveCandidate(dir,next,{wave:2,previous:out,npmCli:'/local/npm-cli.js',run:(exe,args,opts)=>{
  const project=opts.cwd.split(/[/\\]/).at(-1);calls.push([project,args[1],args[2]]);
  assert.ok(args.includes('--ignore-scripts'));
  if(args[1]==='view')return {status:0,stdout:JSON.stringify({version:'1.2.2',dist:{tarball:'https://registry.npmjs.org/source-map-js/-/source-map-js-1.2.2.tgz',integrity:'sha512-'+'A'.repeat(86)+'=='}})};
  if(args[1]==='audit')return result();
  assert.equal(args[1],'install');assert.ok(projects.slice(1,3).includes(project));
  const file=join(opts.cwd,'package-lock.json'),l=read(file);
  assert.ok(!l.packages['node_modules/source-map-js']);
  l.packages['node_modules/source-map-js']={...read(join(out,project,'package-lock.json')).packages['node_modules/source-map-js'],version:'1.2.2'};
  writeFileSync(file,JSON.stringify(l));return {status:0,stdout:'synthetic only'};
 }});
 assert.equal(retried.resolutionPassed,true,retried.error);assert.equal(retried.releaseReady,false);
 assert.deepEqual(calls.filter(c=>c[1]==='view').map(c=>c[2]),['source-map-js@1.2.2']);
 assert.deepEqual(calls.filter(c=>c[1]==='install').map(c=>c[0]),projects.slice(1,3));
 assert.deepEqual(calls.filter(c=>c[1]==='audit').map(c=>c[0]),projects);
 for(const project of ['ensemble-ui','ensemble-react','ensemble-vue'])assert.deepEqual(readFileSync(join(next,project,'package-lock.json')),readFileSync(join(out,project,'package-lock.json')));
 assert.deepEqual(retrySeed(dir,out).previousFingerprint,prior.previousFingerprint);
 assert.deepEqual(makePlan(dir,2).sourceFingerprint,before);
});


test('framework refresh evicts only stale selected cohort roots and their nested records, never source or unrelated rows',fullWorkspaceOnly,()=>{
 for(const project of projects){
  const original=read(join(root,project,'package-lock.json'));
  if(project==='ensemble-ui'||project.startsWith('ensemble-angular'))for(const name of ['core','forms'])original.packages[`node_modules/@angular/${name}`].version='20.3.30';
  if(project==='ensemble-vue')for(const name of ['vue','@vue/server-renderer'])original.packages[`node_modules/${name}`].version='3.5.41';
  const snapshot=structuredClone(original);
  const {seed,removed}=refreshFrameworkSeed(original,project,2);
  assert.deepEqual(original,snapshot);assert.deepEqual(seed.packages[''],original.packages['']);
  assert.deepEqual(refreshFrameworkSeed(original,project,1),{seed:original,removed:[]});
  for(const [path,row] of Object.entries(original.packages)){
   if(!removed.some(r=>r.path===path))assert.deepEqual(seed.packages[path],row);
   else assert.ok(!Object.hasOwn(seed.packages,path));
  }
  if(project==='ensemble-react')assert.equal(removed.length,0);
  if(project==='ensemble-vue'){
   assert.ok(removed.some(r=>r.path==='node_modules/@vue/server-renderer'));
   for(const name of ['devtools-api','devtools-kit','language-core','tsconfig'])assert.deepEqual(seed.packages[`node_modules/@vue/${name}`],original.packages[`node_modules/@vue/${name}`]);
  }
  if(project==='ensemble-ui'||project.startsWith('ensemble-angular')){
   assert.ok(removed.some(r=>r.path==='node_modules/@angular/forms'));
   assert.ok(removed.some(r=>r.path==='node_modules/@angular/core'));
   assert.ok(removed.every(r=>r.path.startsWith('node_modules/@angular/')));
  }
 }
 const original={packages:{'':{},'node_modules/@angular/core':{version:'20.3.30'},'node_modules/@angular/core/node_modules/helper':{version:'1.0.0'},'node_modules/@angular/core-extra':{version:'20.3.30'},'node_modules/@angular/common':{version:'20.3.34'},'node_modules/helper':{version:'2.0.0'}}};
 const {seed,removed}=refreshFrameworkSeed(original,'ensemble-ui',2);
 assert.deepEqual(removed.map(r=>r.path),['node_modules/@angular/core','node_modules/@angular/core/node_modules/helper']);
 assert.equal(seed.packages['node_modules/@angular/common'].version,'20.3.34');assert.equal(seed.packages['node_modules/@angular/core-extra'].version,'20.3.30');assert.equal(seed.packages['node_modules/helper'].version,'2.0.0');
});


test('scoped retry refresh removes stale matching major records and nested subtrees only',()=>{
 const original={packages:{'':{},'node_modules/immutable':{version:'5.1.4'},'node_modules/source-map-js':{version:'1.2.1'},'node_modules/micromatch/node_modules/picomatch':{version:'2.3.1'},'node_modules/micromatch/node_modules/picomatch/node_modules/child':{version:'1.0.0'},'node_modules/picomatch':{version:'4.0.7'},'node_modules/immutable-old':{version:'5.1.4'},'node_modules/sass/node_modules/immutable':{version:'4.3.7'},'node_modules/other':{version:'1.0.0'}}};
 const snapshot=structuredClone(original),{seed,removed}=refreshScopedSeed(original,'ensemble-angular');
 assert.deepEqual(original,snapshot);assert.deepEqual(removed.map(r=>r.path),['node_modules/immutable','node_modules/micromatch/node_modules/picomatch','node_modules/micromatch/node_modules/picomatch/node_modules/child','node_modules/source-map-js']);
 assert.deepEqual(Object.keys(seed.packages),['','node_modules/picomatch','node_modules/immutable-old','node_modules/sass/node_modules/immutable','node_modules/other']);
 assert.deepEqual(refreshScopedSeed(original,'ensemble-react'),{seed:original,removed:[]});
});

// The adopted source passes every selected wave-two target without treating
// the remaining security findings as approved.
test('second-wave adopted locks preserve selected targets and linked producer headers',fullWorkspaceOnly,()=>{
 const inv=inspectDependencies(root),producer=read(join(root,manifest));
 assert.equal(inv.inventoryPassed,true);assert.deepEqual(targetIssues(inv,2),[]);
 assert.ok(inv.findings.every(f=>['lifecycle-review','advisory'].includes(f.kind)));assert.ok(inv.findings.some(f=>f.name==='tar'));assert.ok(!inv.findings.some(f=>f.name==='vite'||f.name==='cross-spawn'||f.name==='postcss'));
 assert.equal(inv.releaseReady,false);
 for(const project of projects.slice(1)){
  const linked=read(join(root,project,'package-lock.json')).packages['../ensemble-ui'];
  assert.equal(linked.version,producer.version);
  for(const field of ['dependencies','devDependencies','peerDependencies','peerDependenciesMeta','engines'])assert.deepEqual(linked[field],producer[field]);
 }
});

test('third wave changes only reviewed candidate fields and retains earlier pins and consumer contract',fullWorkspaceOnly,()=>{
 for(const project of projects){
  const pkg=read(join(root,project,'package.json')),next=proposedManifest(pkg,project,3);
  for(const key of ['scripts','peerDependencies','peerDependenciesMeta','exports','files','private','engines'])assert.deepEqual(next[key],pkg[key]);
  for(const [name,value] of Object.entries(pkg.overrides??{}))assert.deepEqual(next.overrides[name],value);
  assert.ok(!Object.keys(next.overrides??{}).some(n=>!Object.hasOwn(pkg.overrides??{},n)&&/^(tar|glob|css-what|minimatch@10)(@|$)/.test(n)));
  if(project==='ensemble-ui'){assert.equal(next.devDependencies.puppeteer,'26.2.0');assert.deepEqual(next.dependencies,pkg.dependencies);}
  if(project==='ensemble-react')assert.equal(next.dependencies['react-router'],'7.18.5');
  if(project==='ensemble-vue')assert.deepEqual(next,pkg);
 }
 const specs=publishedTargets(3);assert.ok(specs.includes('puppeteer@26.2.0'));assert.ok(specs.includes('semver@7.8.6'));assert.ok(specs.includes('tmp@0.2.7'));assert.ok(!specs.some(s=>s.startsWith('vite@')||s.startsWith('tar@')));
 assert.equal(makePlan(root,3).wave,3);assert.equal(makePlan(root,3).releaseReady,false);
 assert.ok(resolutionArgs('/local/npm-cli.js',3).includes('--engine-strict=true'));assert.ok(!resolutionArgs('/local/npm-cli.js',2).includes('--engine-strict=true'));
});
test('third-wave seed refresh evicts only reviewed stale roots and the browser cohort',fullWorkspaceOnly,()=>{
 const original=read(join(root,'ensemble-ui','package-lock.json'));
 // Explicit stale versions, independent of the adopted live lock.
 original.packages['node_modules/puppeteer'].version='24.43.1';
 original.packages['node_modules/@babel/core/node_modules/semver'].version='6.3.1';
 const snapshot=structuredClone(original);
 const {seed,removed}=refreshThirdSeed(original,'ensemble-ui');
 assert.deepEqual(original,snapshot);assert.ok(removed.some(r=>r.path==='node_modules/puppeteer'));assert.ok(removed.some(r=>r.path==='node_modules/puppeteer-core'));assert.ok(removed.some(r=>r.path==='node_modules/@puppeteer/browsers'));
 assert.ok(removed.some(r=>r.path==='node_modules/@babel/core/node_modules/semver'));
 for(const name of ['@angular/core','@stencil/core','typescript','glob','minimatch','tslib'])assert.deepEqual(seed.packages[`node_modules/${name}`],original.packages[`node_modules/${name}`]);
 const vue=read(join(root,'ensemble-vue','package-lock.json'));assert.deepEqual(refreshThirdSeed(vue,'ensemble-vue'),{seed:vue,removed:[]});
});
test('new policy catches both semver branches, remaining tar and tmp 0.2.6 without claiming clearance',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);edit(lock,l=>{l.packages['node_modules/@babel/core/node_modules/semver'].version='6.3.1';l.packages['node_modules/semver'].version='7.8.5';});edit('ensemble-angular/package-lock.json',l=>{l.packages['node_modules/tmp'].version='0.2.6';});
 const inv=inspectDependencies(dir),semver=inv.findings.filter(f=>f.id==='GHSA-rfgr-cjwv-66j6');
 assert.ok(semver.some(f=>f.version==='6.3.1'));assert.ok(semver.some(f=>f.version==='7.7.2'||f.version==='7.8.5'));
 assert.ok(inv.findings.some(f=>f.id==='GHSA-7c78-jf6q-g5cm'));assert.ok(inv.findings.some(f=>f.name==='tar'));assert.equal(inv.releaseReady,false);
});
test('third-wave preflight fails closed before any resolution if a registry version is missing',fullWorkspaceOnly,t=>{
 const {dir}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-wave3-preflight-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));
 const before=makePlan(dir,3).sourceFingerprint,calls=[];
 const specs=publishedTargets(3),missing=['follow-redirects@1.16.3','zod@4.6.7'];
 assert.ok(missing.every(spec=>specs.includes(spec)));assert.ok(!specs.includes('follow-redirects@1.15.12'));
 const out=join(parent,'candidate'),r=resolveCandidate(dir,out,{wave:3,npmCli:'/local/npm-cli.js',run:(exe,args)=>{
  assert.equal(args[1],'view');const spec=args[2];calls.push(spec);
  if(spec===missing[0])return {status:1,stderr:'synthetic ETARGET',stdout:''};
  const i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);
  return {status:0,stdout:JSON.stringify({version,dist:{tarball:`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`,integrity:spec===missing[1]?'invalid':'sha512-'+'A'.repeat(86)+'=='}})};
 }});
 assert.deepEqual(calls,specs);assert.equal(r.resolutionPassed,false);assert.equal(r.onlineAuditPassed,false);assert.match(r.error,/Registry preflight failed/);assert.equal(r.releaseReady,false);
 assert.deepEqual(makePlan(dir,3).sourceFingerprint,before);
 const report=read(join(out,'security-resolution-report.json'));
 assert.deepEqual(report.registryPreflight.failed.map(f=>f.spec),missing);assert.deepEqual(report.registryPreflight.passed,specs.filter(spec=>!missing.includes(spec)));
 assert.equal(report.stages.find(s=>s.label.includes(missing[0])).stderr,'synthetic ETARGET');assert.deepEqual(report.seedRefreshes,[]);assert.deepEqual(report.changes,[]);
 for(const project of projects)assert.deepEqual(read(join(out,project,'package-lock.json')),read(join(dir,project,'package-lock.json')));
});
// Simulate registry-generated rows, not a real install. Keep a second run with
// a stale prior-wave target and a stale linked producer record to prove rejection.
test('third-wave resolution preserves deferred major migrations and rejects prior-wave regressions and stale links',fullWorkspaceOnly,t=>{
 const {dir}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-wave3-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));
 const before=makePlan(dir,3).sourceFingerprint;
 for(const breakCandidate of [false,true]){
  const out=join(parent,breakCandidate?'bad':'good'),calls=[];
  const r=resolveCandidate(dir,out,{wave:3,npmCli:'/local/npm-cli.js',run:(exe,args,opts)=>{
   const project=opts.cwd.split(/[/\\]/).at(-1);calls.push([project,args[1]]);assert.ok(args.includes('--ignore-scripts'));
   if(args[1]==='view'){const spec=args[2],i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);return {status:0,stdout:JSON.stringify({version,dist:{tarball:`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`,integrity:'sha512-'+'A'.repeat(86)+'=='}})};}
   if(args[1]==='audit')return result();
   assert.equal(args[1],'install');assert.ok(args.includes('--engine-strict=true'));
   const file=join(opts.cwd,'package-lock.json'),l=read(file),p=read(join(opts.cwd,'package.json')),target=waveThreeTargets[project],old=read(join(dir,project,'package-lock.json'));
   assert.deepEqual(l,refreshThirdSeed(old,project).seed);
   for(const {path} of refreshThirdSeed(old,project).removed)l.packages[path]=structuredClone(old.packages[path]);
   for(const [path,row] of Object.entries(l.packages)){
    const name=path.split('node_modules/').at(-1),major=row.version?.split('.')[0],pin=target.overrides?.[`${name}@${major}`];if(pin)row.version=pin;
    if(path===`node_modules/${name}`){const direct=target.dependencies?.[name]??target.devDependencies?.[name];if(direct)row.version=direct;}
    if(project==='ensemble-ui'&&['basic-ftp','extract-zip','zod'].includes(name)){delete l.packages[path];}
   }
   for(const field of ['dependencies','devDependencies'])l.packages[''][field]=p[field];
   if(project!=='ensemble-ui'&&!(breakCandidate&&project==='ensemble-vue')){
    const producer=read(join(out,'ensemble-ui/package.json'));for(const field of ['version','dependencies','devDependencies','peerDependencies','peerDependenciesMeta','engines'])l.packages['../ensemble-ui'][field]=producer[field];
   }
   if(breakCandidate&&project==='ensemble-angular')l.packages['node_modules/vite'].version='7.1.11';
   if(breakCandidate&&project==='ensemble-vue')l.packages['../ensemble-ui'].devDependencies.puppeteer='24.43.1';
   writeFileSync(file,JSON.stringify(l));return {status:0,stdout:'synthetic only'};
  }});
  const evidence=read(join(out,'security-resolution-report.json'));
  assert.equal(calls.filter(c=>c[1]==='install').length,5);assert.equal(calls.filter(c=>c[1]==='audit').length,5);assert.equal(r.releaseReady,false);
  assert.ok(evidence.candidateFindings.some(f=>f.name==='tar'));assert.ok(evidence.candidateFindings.some(f=>f.name==='glob'));
  if(!breakCandidate){assert.equal(r.resolutionPassed,true,JSON.stringify({error:r.error,targets:evidence.targetIssues,blocking:evidence.blockingFindings,link:evidence.linkedProducerIssues}));assert.deepEqual(evidence.targetIssues,[]);assert.deepEqual(evidence.linkedProducerIssues,[]);}
  else{assert.equal(r.resolutionPassed,false);assert.ok(evidence.targetIssues.some(f=>f.name==='vite'));assert.ok(evidence.linkedProducerIssues.some(f=>f.project==='ensemble-vue'));}
 }
 assert.deepEqual(makePlan(dir,3).sourceFingerprint,before);
});


test('follow-redirects corrected advisory boundaries reject vulnerable 1.16 releases',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t),ids=['GHSA-r4q5-vmmm-2653','GHSA-q3jh-wrc6-jgq8','GHSA-8r9p-f939-6h3c','GHSA-mrwp-f3q8-3g9p'];
 for(const [version,expected] of [['1.15.11',[ids[0]]],['1.15.12',[ids[0]]],['1.16.0',ids.slice(1)],['1.16.1',[ids[3]]],['1.16.2',[]],['1.16.3',[]]]){
  edit('ensemble-angular/package-lock.json',l=>{l.packages['node_modules/follow-redirects'].version=version;});
  const found=inspectDependencies(dir).findings.filter(f=>f.project==='ensemble-angular'&&ids.includes(f.id)).map(f=>f.id).sort();assert.deepEqual(found,[...expected].sort(),version);
 }
});


test('third-wave adopted checkpoint retains all selected targets and linked producer metadata',fullWorkspaceOnly,()=>{
 const inventory=inspectDependencies(root);
 assert.equal(inventory.inventoryPassed,true);assert.deepEqual(targetIssues(inventory,3),[]);assert.deepEqual(linkedProducerIssues(root),[]);
 assert.ok(inventory.findings.some(f=>f.name==='tar'));assert.ok(inventory.findings.some(f=>f.name==='glob'));
 assert.ok(!inventory.findings.some(f=>f.kind==='advisory'&&['basic-ftp','extract-zip','react-router','semver','moment'].includes(f.name)));
 assert.equal(inventory.releaseReady,false);
});


test('fourth wave is a review-only major trial without legacy glob or tar overrides',fullWorkspaceOnly,()=>{
 assert.deepEqual(publishedTargets(4),['css-what@8.1.0','glob@15.0.3','minimatch@11.0.13','node-gyp@13.2.0','tar@8.1.9']);
 for(const project of projects){
  const pkg=read(join(root,project,'package.json')),next=proposedManifest(pkg,project,4);
  for(const field of ['dependencies','devDependencies','peerDependencies','engines','scripts','files','exports','private'])assert.deepEqual(next[field],pkg[field]);
  for(const [key,val] of Object.entries(pkg.overrides??{}))assert.deepEqual(next.overrides[key],val);
  assert.ok(!Object.keys(next.overrides??{}).some(k=>['glob','glob@7','tar','tar@7','minimatch'].includes(k)));
 }
 assert.equal(makePlan(root,4).releaseReady,false);assert.ok(resolutionArgs('/local/npm-cli.js',4).includes('--engine-strict=true'));
 assert.deepEqual(waveFourTargets['ensemble-vue'],{});
});
test('major refresh leaves legacy records intact and preserves all earlier gates',fullWorkspaceOnly,()=>{
 const original=read(join(root,'ensemble-angular/package-lock.json'));
 // Explicit stale rows reproduce the pre-adoption seed independent of current locked versions.
 for(const [path,version] of Object.entries({'node_modules/ignore-walk/node_modules/minimatch':'10.0.3','node_modules/node-gyp':'12.4.0','node_modules/css-what':'7.0.0'}))original.packages[path].version=version;
 const snapshot=structuredClone(original);
 const {seed,removed}=refreshScopedSeed(original,'ensemble-angular',4);
 assert.deepEqual(original,snapshot);assert.ok(removed.some(r=>r.path==='node_modules/ignore-walk/node_modules/minimatch'));assert.ok(removed.some(r=>r.path==='node_modules/node-gyp'));assert.ok(removed.some(r=>r.path==='node_modules/css-what'));
 for(const name of ['glob','tar','minimatch','@angular/core','vite','postcss'])assert.deepEqual(seed.packages[`node_modules/${name}`],original.packages[`node_modules/${name}`]);
 const inv=inspectDependencies(root);assert.deepEqual(targetIssues(inv,3),[]);assert.deepEqual(targetIssues(inv,4),[]);
 const stale=structuredClone(inv);stale.projects.find(p=>p.project==='ensemble-angular').entries.find(e=>e.path==='node_modules/ignore-walk/node_modules/minimatch').version='10.0.3';assert.ok(targetIssues(stale,4).some(f=>f.name==='minimatch'));
 const broken=structuredClone(inv);broken.projects[0].entries.find(e=>e.name==='puppeteer').version='24.43.1';assert.ok(targetIssues(broken,4).some(f=>f.name==='puppeteer'));
});
test('node-gyp needs its own resolved tar 8 edge, not an unrelated tar record',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);assert.deepEqual(majorMigrationIssues(dir),[]);
 for(const project of projects.filter(p=>p.startsWith('ensemble-angular')))edit(`${project}/package-lock.json`,l=>{l.packages['node_modules/node-gyp'].version='12.4.0';l.packages['node_modules/node-gyp'].dependencies.tar='^7.5.4';delete l.packages['node_modules/node-gyp/node_modules/tar'];});
 assert.equal(majorMigrationIssues(dir).length,2);
 for(const project of projects.filter(p=>p.startsWith('ensemble-angular'))){edit(`${project}/package-lock.json`,l=>{
  const row=l.packages['node_modules/node-gyp'];row.version='13.2.0';row.dependencies.tar='^8.0.2';l.packages['node_modules/other/node_modules/tar']={version:'8.1.9'};
 });}
 assert.equal(majorMigrationIssues(dir).length,2);
 for(const project of projects.filter(p=>p.startsWith('ensemble-angular')))edit(`${project}/package-lock.json`,l=>{l.packages['node_modules/node-gyp/node_modules/tar']={version:'8.1.9'};});
 assert.deepEqual(majorMigrationIssues(dir),[]);
 assert.ok(deferredMajorFinding({kind:'advisory',name:'tar',version:'7.5.24'}));assert.ok(!deferredMajorFinding({kind:'advisory',name:'tar',version:'8.0.0'}));assert.ok(!deferredMajorFinding({kind:'missing-or-invalid-integrity',name:'glob',version:'7.2.3'}));
});
test('fourth wave retains earlier targets, verifies registry metadata, reuses Vue and reports legacy blockers',fullWorkspaceOnly,t=>{
 const {dir}=fixture(t),parent=mkdtempSync(join(tmpdir(),'eui-wave4-'));t.after(()=>rmSync(parent,{recursive:true,force:true}));
 const before=makePlan(dir,4).sourceFingerprint, sri='sha512-'+ 'A'.repeat(86)+'==';
 const meta=(name,version)=>({version,resolved:`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`,integrity:sri});
 for(const invalid of [false,true]){
  const out=join(realPath(parent),invalid?'bad':'good'),calls=[];
  const r=resolveCandidate(dir,out,{wave:4,npmCli:'/local/npm-cli.js',run:(_exe,args,opts)=>{
   calls.push(args[1]);
   if(args[1]==='view'){const spec=args[2],i=spec.lastIndexOf('@'),m=meta(spec.slice(0,i),spec.slice(i+1));return {status:0,stdout:JSON.stringify({version:m.version,dist:{tarball:m.resolved,integrity:m.integrity}})};}
   if(args[1]==='audit')return result();
   // Synthetic resolver: use original records and replace just migrated versions.
   const project=opts.cwd.split(/[/\\]/).at(-1),file=join(opts.cwd,'package-lock.json'),l=read(join(dir,project,'package-lock.json')),pins=waveFourTargets[project].overrides;
   for(const [path,row] of Object.entries(l.packages)){
    const name=path.split('node_modules/').at(-1),pin=pins[`${name}@${row.version?.split('.')[0]}`];if(pin)Object.assign(row,meta(name,pin));
    if(name==='node-gyp'){row.dependencies.tar='^8.0.2';l.packages[`${path}/node_modules/tar`]={...l.packages['node_modules/tar'],...meta('tar','8.1.9')};}
   }
   if(invalid&&project==='ensemble-ui')l.packages['node_modules/css-what'].integrity='sha512-'+ 'B'.repeat(86)+'==';
   writeFileSync(file,JSON.stringify(l));return {status:0,stdout:'synthetic only'};
  }});
  const evidence=read(join(out,'security-resolution-report.json'));
  assert.equal(calls.filter(c=>c==='view').length,5);assert.equal(calls.filter(c=>c==='install').length,4);assert.equal(calls.filter(c=>c==='audit').length,5);
  assert.equal(r.resolutionPassed,!invalid,JSON.stringify({error:r.error,targets:evidence.targetIssues,blocking:evidence.blockingFindings,edges:evidence.majorMigrationIssues,metadata:evidence.targetMetadataIssues,deferred:evidence.deferredIncreases}));assert.equal(r.releaseReady,false);assert.equal(evidence.compatibilityValidationRequired,true);
  assert.deepEqual(evidence.reusedProjects,['ensemble-vue']);assert.equal(evidence.deferredFindings.length,46);assert.equal(evidence.targetMetadataIssues.length,invalid?1:0);
  assert.equal(digest(readFileSync(join(out,'ensemble-vue/package-lock.json'))),digest(readFileSync(join(dir,'ensemble-vue/package-lock.json'))));
  if(invalid)assert.throws(()=>reviewTrial(dir,out));
  else{
   const review=reviewTrial(dir,out);assert.equal(review.compatibilityValidationRequired,true);assert.equal(review.releaseReady,false);assert.equal(review.deferredFindings.length,46);
   // Exercise a directory alias even on platforms whose tmpdir is already canonical.
   const physicalParent=join(realPath(parent),'trial-parent'),alias=join(parent,'trial-alias');
   mkdirSync(physicalParent);symlinkSync(physicalParent,alias,'junction');
   const trial=join(alias,'trial'),canonicalTrial=join(physicalParent,'trial');let calls=0;
   const installed=prepareTrial(dir,out,trial,{install:true,npmCli:'/local/npm-cli.js',run:(_exe,args,opts)=>{
    calls++;assert.equal(args[1],'ci');assert.ok(args.includes('--ignore-scripts'));assert.ok(args.includes('--offline=true'));assert.equal(opts.cwd,join(canonicalTrial,'workspace',projects[calls-1]));assert.equal(opts.shell,false);
    // Synthetic install only; the manifest is read, never executed.
    if(calls===1){const p=join(opts.cwd,'node_modules','puppeteer');mkdirSync(p,{recursive:true});writeFileSync(join(p,'package.json'),JSON.stringify({version:'26.2.0',scripts:{postinstall:'node install.mjs'}}));writeFileSync(join(p,'install.mjs'),'throw Error("must not run")');}
    return {status:0,stdout:'synthetic only'};
   }});
   assert.equal(installed.installPassed,true,installed.error??'Trial installation failed');assert.equal(installed.destination,canonicalTrial);assert.equal(calls,5);assert.equal(installed.compatibilityPassed,false);assert.equal(installed.lifecycleApproved,false);assert.equal(installed.releaseReady,false);
   const evidence=read(join(trial,'security-trial-report.json'));assert.ok(evidence.lifecycle.some(x=>x.name==='puppeteer'&&x.files?.some(f=>f.path==='install.mjs'&&f.text.includes('must not run'))));
   assert.throws(()=>prepareTrial(dir,out,out));
   const file=join(out,'ensemble-vue/package-lock.json');writeFileSync(file,readFileSync(file,'utf8')+' ');assert.throws(()=>reviewTrial(dir,out));
  }
 }
 assert.deepEqual(makePlan(dir,4).sourceFingerprint,before);
});


test('trial install is offline by default, cache-first online by explicit opt-in, and never enables scripts',()=>{
 for(const online of [false,true]){const args=trialInstallArgs('/local/npm-cli.js',online);for(const flag of ['--ignore-scripts','--install-links=false','--strict-peer-deps','--engine-strict=true','--legacy-peer-deps=false','--force=false','--prefer-offline=true',`--offline=${!online}`])assert.ok(args.includes(flag));assert.equal(args[1],'ci');assert.ok(!args.includes('install'));}
 assert.throws(()=>trialInstallArgs('npm'));
});

test('fourth-wave adopted checkpoint retains reviewed scoped targets, producer links and remaining blockers',fullWorkspaceOnly,()=>{
 const inventory=inspectDependencies(root);
 assert.equal(inventory.inventoryPassed,true);assert.deepEqual(targetIssues(inventory,4),[]);assert.deepEqual(majorMigrationIssues(root),[]);assert.deepEqual(linkedProducerIssues(root),[]);
 assert.ok(inventory.findings.some(f=>f.kind==='advisory'&&f.name==='glob'&&f.version==='7.2.3'));
 assert.ok(inventory.findings.some(f=>f.kind==='advisory'&&f.name==='tar'&&f.version==='7.5.24'));
 assert.ok(inventory.findings.some(f=>f.kind==='lifecycle-review'));assert.equal(inventory.releaseReady,false);
 for(const project of projects){
  const pkg=read(join(root,project,'package.json'));
  for(const key of ['glob','glob@7','tar','tar@7','minimatch'])assert.ok(!Object.hasOwn(pkg.overrides??{},key));
 }
});

test('producer publication keeps showcase findings visible and blocks new producer lifecycle identities',fullWorkspaceOnly,t=>{
 const {dir,edit}=fixture(t);
 const r=inspectDependencies(dir,{...online,run:(exe,args,opts)=>opts.cwd.endsWith('ensemble-angular')?result({...emptyCounts,total:1,high:1},{tar:{severity:'high',nodes:['node_modules/tar'],via:['advisory']}},1):result()});
 assert.equal(r.producerReleaseReady,true);
 assert.equal(r.releaseReady,false);
 assert.equal(r.projects.find(p=>p.project==='ensemble-angular').onlineAudit.status,'findings');
 edit(lock,l=>{l.packages['node_modules/tslib'].hasInstallScript=true;});
 const changed=inspectDependencies(dir,{...online,run:()=>result()});
 assert.equal(changed.producerReleaseReady,false);
 assert.ok(changed.producerBlockers.some(f=>f.kind==='lifecycle-review'&&f.path==='node_modules/tslib'));
});

test('producer and available showcases are audited without absent checkouts',()=>{
 const report=inspectDependencies(root);
 const available=projects.filter(p=>existsSync(join(root,p)));
 assert.deepEqual(report.projects.map(p=>p.project),available);
 assert.deepEqual(report.skippedProjects,projects.filter(p=>!available.includes(p)));
 assert.equal(report.fullWorkspaceChecked,completeWorkspace);
 assert.equal(report.inventoryPassed,true);
 if(!completeWorkspace) assert.equal(report.releaseReady,false);
});
