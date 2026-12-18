// Review-only wave-four candidate. Never execute package lifecycle scripts or builds here.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,lstatSync,realpathSync,readdirSync} from 'node:fs';
import {join,dirname,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {projects,inspectDependencies,parseAuditResult} from './audit-dependencies.mjs';
import {makePlan,proposedManifest,lockChanges,directDrift,targetIssues,linkedProducerIssues,majorMigrationIssues,deferredMajorFinding,publishedTargets,validateIntegrityMetadata,lifecycleEvidence} from './security-remediation.mjs';
import {externalDirectory,sourcePaths,originalFingerprint} from '../qa/release/release-workspace.mjs';
import {fingerprint,digest,inside} from '../qa/quality/quality-provenance.mjs';
const policy='ensemble-ui/scripts/validation/dependency-policy.json';
const paths=projects.flatMap(p=>[`${p}/package.json`,`${p}/package-lock.json`]);
const read=(r,p)=>JSON.parse(readFileSync(join(r,p),'utf8'));
const write=(r,p,x)=>writeFileSync(join(r,p),JSON.stringify(x,null,2)+'\n');
export function reviewTrial(root,candidate){
 const dir=externalDirectory(root,candidate,{existing:true}),plan=makePlan(root,4);
 const candidateFingerprint=fingerprint(dir,[...paths,policy,'security-resolution-report.json']);
 const report=read(dir,'security-resolution-report.json');
 assert.equal(report.wave,4);assert.equal(report.sourceVersion,plan.sourceVersion);assert.equal(report.resolutionPassed,true,'Resolution did not pass');assert.equal(report.compatibilityValidationRequired,true);assert.equal(report.releaseReady,false);
 assert.deepEqual(report.sourceFingerprint,plan.sourceFingerprint,'Source fingerprint mismatch');assert.deepEqual(report.targets,plan.targets);assert.deepEqual(read(dir,policy),read(root,policy));
 const specs=publishedTargets(4),metadata=new Map();
 assert.deepEqual(report.registryPreflight.targets,specs);assert.deepEqual(report.registryPreflight.passed,specs);assert.deepEqual(report.registryPreflight.failed,[]);
 for(const spec of specs){const stages=report.stages.filter(s=>s.label===`verify published target ${spec}`);assert.equal(stages.length,1);const s=stages[0];assert.equal(s.exitCode,0);assert.equal(s.error,null);const i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1),data=JSON.parse(s.stdout),resolved=`https://registry.npmjs.org/${name}/-/${name.split('/').at(-1)}-${version}.tgz`;metadata.set(spec,{resolved,integrity:validateIntegrityMetadata({version,resolved},data)});}
 const inventory=inspectDependencies(dir);assert.equal(inventory.inventoryPassed,true);assert.deepEqual(inventory.findings,report.candidateFindings);assert.deepEqual(targetIssues(inventory,4),[]);assert.deepEqual(linkedProducerIssues(dir),[]);assert.deepEqual(majorMigrationIssues(dir),[]);
 const deferred=inventory.findings.filter(deferredMajorFinding);assert.ok(inventory.findings.every(f=>f.kind==='lifecycle-review'||deferredMajorFinding(f)),'Unexpected candidate finding');assert.ok(deferred.every(f=>plan.findings.some(o=>o.project===f.project&&o.path===f.path&&o.id===f.id&&o.version===f.version)),'New deferred advisory path');
 assert.equal(report.changes.length,projects.length);assert.equal(report.onlineAudit.length,projects.length);
 let matchedTargetRecords=0;const reviews=[];
 for(const p of inventory.projects){const project=p.project,m=`${project}/package.json`,l=`${project}/package-lock.json`,pkg=read(dir,m),before=read(root,l),after=read(dir,l);assert.deepEqual(pkg,proposedManifest(read(root,m),project,4));assert.deepEqual(directDrift(before,after,pkg,project,4),[]);const rows=lockChanges(before,after);assert.deepEqual(rows,report.changes.find(c=>c.project===project)?.rows);const a=report.onlineAudit.find(a=>a.project===project);assert.equal(a.manifestSha256,p.manifestSha256);assert.equal(a.lockSha256,p.lockSha256);assert.deepEqual(a.issues,[]);const parsed=parseAuditResult({status:a.exitCode,stdout:JSON.stringify({auditReportVersion:2,metadata:{vulnerabilities:a.counts},vulnerabilities:a.vulnerabilities})});assert.equal(parsed.status,a.status);assert.ok(['clean','findings'].includes(parsed.status),'Incomplete submitted audit');for(const v of Object.values(a.vulnerabilities))for(const path of v.nodes)assert.ok(Object.hasOwn(after.packages,path),'Audit node absent from lock');for(const e of p.entries){const meta=metadata.get(`${e.name}@${e.version}`);if(meta){assert.equal(e.integrity,meta.integrity);assert.equal(e.resolved,meta.resolved);matchedTargetRecords++;}}
  if(project==='ensemble-vue')for(const path of [m,l])assert.equal(digest(readFileSync(join(dir,path))),digest(readFileSync(join(root,path))),'Reused Vue inputs changed');
  reviews.push({project,changedRecords:rows.length,counts:a.counts,manifestSha256:p.manifestSha256,lockSha256:p.lockSha256});
 }
 assert.deepEqual(fingerprint(dir,[...paths,policy,'security-resolution-report.json']),candidateFingerprint);
 return {dir,sourceFingerprint:plan.sourceFingerprint,candidateFingerprint,matchedTargetRecords,projects:reviews,findings:inventory.findings,deferredFindings:deferred,compatibilityValidationRequired:true,releaseReady:false};
}
export function trialInstallArgs(npmCli,online=false){
 assert.ok(npmCli&&/[/\\]npm-cli\.js$/i.test(npmCli),'Run through npm run audit:remediation');
 return [npmCli,'ci','--ignore-scripts','--install-links=false','--strict-peer-deps','--engine-strict=true','--legacy-peer-deps=false','--force=false','--include=dev','--include=optional','--include=peer','--audit=false','--fund=false','--registry=https://registry.npmjs.org/','--replace-registry-host=never',`--offline=${!online}`,'--prefer-offline=true','--prefer-online=false','--fetch-retries=0','--fetch-timeout=30000','--loglevel=notice'];
}
// Only inventory installed registry-package files; never follow links or include nested dependencies.
function packageEvidence(workspace,row){
 const dir=join(workspace,row.project,row.path),files=[];let total=0;
 function walk(p){for(const name of readdirSync(p).sort()){if(name==='node_modules')continue;const path=join(p,name),s=lstatSync(path);assert.ok(!s.isSymbolicLink(),'Unexpected linked package file');if(s.isDirectory())walk(path);else{assert.ok(s.isFile());const key=relative(dir,path).replaceAll('\\','/');const bytes=readFileSync(path);const item={path:key,bytes:bytes.length,sha256:digest(bytes)};
 // Include bounded textual code for manual review; no binary payloads. Complete file hashes retained.
 if(/\.(?:[cm]?js|ts|json|py|sh|gyp|gypi|cmd|bat|ps1)$/i.test(name)&&bytes.length<=256*1024&&total+bytes.length<=2*1024*1024){item.text=bytes.toString('utf8');total+=bytes.length;}files.push(item);}}}
 walk(dir);return files;
}
export function prepareTrial(root,candidate,output,{install=false,online=false,npmCli=process.env.npm_execpath,run=spawnSync}={}){
 assert.ok(!online||install);const review=reviewTrial(root,candidate),destination=externalDirectory(root,output);assert.ok(!inside(review.dir,destination)&&!inside(destination,review.dir),'Trial must be separate from candidate');
 const args=install?trialInstallArgs(npmCli,online):null,source=originalFingerprint(root),workspace=join(destination,'workspace');
 mkdirSync(destination);mkdirSync(workspace);const evidence={schema:1,sourceVersion:read(root,'ensemble-ui/package.json').version,review,sourceTreeFingerprint:source.digest,mode:install?(online?'online-cache-first':'offline'):'prepare-only',workspacePrepared:false,installPassed:false,compatibilityPassed:false,lifecycleApproved:false,releaseReady:false,stages:[],lifecycle:[],error:null};
 try{
  // Reuse canonical release allowlist; do not copy local npm configuration, old outputs or installed modules.
  for(const path of sourcePaths(root)){if(path.endsWith('/.npmrc'))continue;const to=join(workspace,path);mkdirSync(dirname(to),{recursive:true});copyFileSync(join(root,path),to);}
  for(const path of paths)copyFileSync(join(review.dir,path),join(workspace,path));
  const expected=fingerprint(workspace,[...paths,policy]);assert.deepEqual(expected.entries,review.candidateFingerprint.entries.filter(([path])=>path!=='security-resolution-report.json'));evidence.workspaceFingerprint=expected;evidence.workspacePrepared=true;
  if(install){for(const project of projects){const r=run(process.execPath,args,{cwd:join(workspace,project),encoding:'utf8',timeout:15*60*1000,maxBuffer:16*1024*1024,windowsHide:true,shell:false,env:{...process.env,PUPPETEER_SKIP_DOWNLOAD:'true'}});evidence.stages.push({project,exitCode:r.status??null,error:r.error?.code??null,signal:r.signal??null,stdout:r.stdout??'',stderr:r.stderr??''});assert.ok(r.status===0&&!r.error&&!r.signal,`Locked install failed: ${project}`);assert.deepEqual(fingerprint(workspace,[...paths,policy]),expected,'Trial inputs changed during install');}evidence.installPassed=true;}
 }catch(error){evidence.error=error.message;}
 try{if(evidence.workspacePrepared){const inv=inspectDependencies(workspace);evidence.lifecycle=lifecycleEvidence(workspace,inv).map(row=>{if(row.status!=='manual-body-review-required')return row;try{return {...row,files:packageEvidence(workspace,row)};}catch(error){return {...row,status:'file-review-incomplete',error:error.message};}});assert.deepEqual(fingerprint(workspace,[...paths,policy]),evidence.workspaceFingerprint,'Trial inputs changed');}assert.deepEqual(originalFingerprint(root),source,'Working source changed');assert.deepEqual(fingerprint(review.dir,[...paths,policy,'security-resolution-report.json']),review.candidateFingerprint,'Candidate changed');}catch(error){evidence.installPassed=false;evidence.error=error.message;}
 write(destination,'security-trial-report.json',evidence);return {destination,workspacePrepared:evidence.workspacePrepared,installPassed:evidence.installPassed,compatibilityPassed:false,lifecycleApproved:false,releaseReady:false,error:evidence.error};
}
