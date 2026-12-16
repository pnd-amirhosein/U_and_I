// Resolve a review candidate outside the working repository. Never apply or install it.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,lstatSync,realpathSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {projects,inspectDependencies} from './audit-dependencies.mjs';
import {externalDirectory} from '../qa/release/release-workspace.mjs';
import {fingerprint,digest,inside} from '../qa/quality/quality-provenance.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const policyPath='ensemble-ui/scripts/validation/dependency-policy.json';
const paths=projects.flatMap(p=>[`${p}/package.json`,`${p}/package-lock.json`]);
const read=(root,path)=>JSON.parse(readFileSync(join(root,path),'utf8'));
const write=(root,path,value)=>writeFileSync(join(root,path),JSON.stringify(value,null,2)+'\n');
const registry='https://registry.npmjs.org/';
const registryFlags=[`--registry=${registry}`,'--replace-registry-host=never','--offline=false','--prefer-offline=false','--prefer-online=true','--fetch-retries=0','--fetch-timeout=30000','--ignore-scripts','--loglevel=notice'];
const integrity=/^sha512-[A-Za-z0-9+/]{86}==$/;
const exact=/^\d+\.\d+\.\d+$/;
const nameOf=p=>p.split('node_modules/').at(-1);
export const targets={
 'ensemble-ui':{overrides:{'@stencil/postcss':{postcss:'8.5.26'}}},
 'ensemble-angular':{overrides:{vite:'7.3.8',postcss:'8.5.26'}},
 'ensemble-angular-web':{overrides:{vite:'7.3.8',postcss:'8.5.26'}},
 'ensemble-react':{devDependencies:{vite:'8.2.6'},overrides:{vite:{rolldown:'1.2.18'}}},
 'ensemble-vue':{devDependencies:{vite:'8.2.6'},overrides:{vite:{rolldown:'1.2.18'}}}
};
// Check exact published targets before spending time resolving any lockfile.
export function publishedTargets(){
 const pins=new Set();
 function collect(fields){for(const [name,value] of Object.entries(fields??{})){if(typeof value==='string'){assert.ok(exact.test(value),'Non-exact remediation target');pins.add(`${name}@${value}`);}else collect(value);}}
 for(const target of Object.values(targets)){collect(target.devDependencies);collect(target.overrides);}
 return [...pins].sort();
}
export function proposedManifest(pkg,project){
 const result=structuredClone(pkg),target=targets[project];assert.ok(target,'Unknown project');
 for(const field of ['overrides','devDependencies'])for(const [name,value] of Object.entries(target[field]??{})){
  if(field==='overrides'&&Object.hasOwn(result[field]??{},name))assert.deepEqual(result[field][name],value,`Existing override needs manual review: ${project}/${name}`);
  if(field==='devDependencies')assert.ok(Object.hasOwn(result[field]??{},name),`Expected direct dependency: ${name}`);
  (result[field]??={})[name]=value;
 }
 return result;
}
export function resolutionArgs(npmCli){
 assert.ok(npmCli&&/[/\\]npm-cli\.js$/i.test(npmCli),'Run through npm run audit:remediation');
 return [npmCli,'install','--package-lock-only','--package-lock=true','--lockfile-version=3','--install-links=false','--audit=false','--fund=false','--strict-peer-deps','--force=false','--legacy-peer-deps=false','--include=dev','--include=optional','--include=peer',...registryFlags];
}
export function validateIntegrityMetadata(row,data){
 assert.ok(exact.test(row.version)&&data?.version===row.version,'Registry version mismatch');
 assert.ok(data.dist?.tarball===row.resolved&&new URL(row.resolved).origin===new URL(registry).origin,'Registry tarball mismatch');
 assert.ok(integrity.test(data.dist?.integrity??''),'Missing registry SHA-512 integrity');return data.dist.integrity;
}
export function lockChanges(before,after){
 const paths=[...new Set([...Object.keys(before.packages),...Object.keys(after.packages)])].sort();
 return paths.filter(path=>JSON.stringify(before.packages[path])!==JSON.stringify(after.packages[path])).map(path=>({path,before:before.packages[path]??null,after:after.packages[path]??null}));
}
export function directDrift(before,after,pkg,project){
 const names=new Set(['dependencies','devDependencies','optionalDependencies','peerDependencies'].flatMap(field=>Object.keys(pkg[field]??{})));
 return [...names].filter(name=>name!=='ensemble-ui'&&!Object.hasOwn(targets[project].devDependencies??{},name)).flatMap(name=>{
  const path=`node_modules/${name}`,a=before.packages[path],b=after.packages[path];
  return a?.version===b?.version&&a?.resolved===b?.resolved&&(!a?.integrity||a.integrity===b?.integrity)?[]:[{name,before:a?.version??null,after:b?.version??null}];
 });
}
export function targetIssues(candidate) {
 const issues=[];
 for(const row of candidate.projects){
  const expected=row.project==='ensemble-ui'?{postcss:'8.5.26'}:row.project.startsWith('ensemble-angular')?{vite:'7.3.8',postcss:'8.5.26'}:{vite:'8.2.6',rolldown:'1.2.18'};
  for(const [name,version] of Object.entries(expected)){
   const rows=row.entries.filter(e=>e.name===name);
   if(!rows.length||rows.some(e=>e.version!==version))issues.push({project:row.project,name,expected:version,actual:rows.map(e=>({path:e.path,version:e.version}))});
  }
 }return issues;
}
export function lifecycleEvidence(root,inventory){
 return inventory.projects.flatMap(project=>project.lifecycle.map(row=>{
  const dir=join(root,project.project,row.path),manifest=join(dir,'package.json');
  const result={project:project.project,...row,status:'not-installed',scripts:null,manifestSha256:null};
  try{
   if(!lstatSync(manifest).isFile()||lstatSync(dir).isSymbolicLink()||!inside(realpathSync(join(root,project.project)),realpathSync(manifest))||realpathSync(manifest)!==join(realpathSync(join(root,project.project)),row.path,'package.json'))return {...result,status:'unsafe-or-linked'};
   const bytes=readFileSync(manifest),pkg=JSON.parse(bytes);result.manifestSha256=digest(bytes);
   result.scripts=Object.fromEntries(['preinstall','install','postinstall','prepare'].filter(k=>typeof pkg.scripts?.[k]==='string').map(k=>[k,pkg.scripts[k]]));
   result.status=pkg.version===row.version?'manual-body-review-required':'version-mismatch';
  }catch(error){if(!['ENOENT','ENOTDIR'].includes(error.code))result.status='unavailable';}
  return result;
 }));
}
export function makePlan(root=ROOT){
 const inventory=inspectDependencies(root);
 assert.ok(inventory.inventoryPassed,'Source inventory invalid');
 return {schema:1,sourceVersion:inventory.sourceVersion,sourceFingerprint:fingerprint(root,[...paths,policyPath]),registry,targets,findings:inventory.findings,lifecycle:lifecycleEvidence(root,inventory),releaseReady:false,scope:'Proposed exact pins and scoped overrides; no package resolution, approval, install or release authorization until explicitly executed and reviewed.'};
}
export function resolveCandidate(root,output,{run=spawnSync,npmCli=process.env.npm_execpath}={}){
 const plan=makePlan(root),args=resolutionArgs(npmCli),destination=externalDirectory(root,output),stages=[],changes=[],drift=[];
 mkdirSync(destination);const report={...plan,scope:'Isolated lockfile-only resolution, no lifecycle execution or installation. Review all manifest/lock changes and validate fresh installs separately.',stages,changes,directDrift:drift,resolutionPassed:false,onlineAuditPassed:false};
 function invoke(project,label,args){
  const r=run(process.execPath,args,{cwd:join(destination,project),encoding:'utf8',timeout:180000,maxBuffer:32*1024*1024,windowsHide:true,shell:false});
  stages.push({project,label,exitCode:r.status??null,error:r.error?.code??null,stdout:r.stdout??'',stderr:r.stderr??''});
  assert.ok(r.status===0&&!r.error&&!r.signal,`${project}: ${label} failed (${r.error?.code??r.signal??r.status})${!r.stdout&&!r.stderr?'; no npm output captured; inspect npm debug log':''}`);return r.stdout;
 }
 try{
  for(const project of projects){mkdirSync(join(destination,project));write(destination,`${project}/package.json`,proposedManifest(read(root,`${project}/package.json`),project));write(destination,`${project}/package-lock.json`,read(root,`${project}/package-lock.json`));}
  mkdirSync(join(destination,dirname(policyPath)),{recursive:true});write(destination,policyPath,read(root,policyPath));
  for(const spec of publishedTargets()){
   const i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);
   const data=JSON.parse(invoke('ensemble-ui',`verify published target ${spec}`,[npmCli,'view',spec,'version','dist','--json',...registryFlags]));
   const tarball=`${registry}${name}/-/${name.split('/').at(-1)}-${version}.tgz`;
   validateIntegrityMetadata({version,resolved:tarball},data);
  }
  for(const project of projects){
   const lockPath=`${project}/package-lock.json`,before=read(root,lockPath),working=read(destination,lockPath);
   for(const finding of plan.findings.filter(f=>f.project===project&&f.kind==='missing-or-invalid-integrity')){
    const row=working.packages[finding.path],name=row.name??nameOf(finding.path);
    assert.ok(/^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name)&&exact.test(row.version),'Invalid registry identity');
    row.integrity=validateIntegrityMetadata(row,JSON.parse(invoke(project,`registry metadata ${name}@${row.version}`,[npmCli,'view',`${name}@${row.version}`,'version','dist','--json',...registryFlags])));
   }
   write(destination,lockPath,working);
   invoke(project,'resolve lockfile',args);
   const after=read(destination,lockPath),pkg=read(destination,`${project}/package.json`);
   assert.deepEqual(pkg,proposedManifest(read(root,`${project}/package.json`),project),'Unexpected manifest mutation');
   changes.push({project,rows:lockChanges(before,after)});drift.push(...directDrift(before,after,pkg,project).map(row=>({project,...row})));
   assert.ok(!lstatSync(join(destination,project,'node_modules'),{throwIfNoEntry:false}),'Unexpected installation directory');
  }
  const candidate=inspectDependencies(destination);report.candidateFindings=candidate.findings;report.inventoryPassed=candidate.inventoryPassed;report.targetIssues=targetIssues(candidate);
  const blocking=candidate.findings.filter(f=>f.kind!=='lifecycle-review');
  assert.ok(candidate.inventoryPassed&&!blocking.length&&!drift.length&&!report.targetIssues.length,'Candidate requires further remediation or direct-dependency review');
  report.resolutionPassed=true;
  const online=inspectDependencies(destination,{online:true,npmCli,offline:false,run:(exe,args,opts)=>run(exe,[...args,...registryFlags],opts)});
  report.onlineAudit=online.projects.map(p=>({project:p.project,manifestSha256:p.manifestSha256,lockSha256:p.lockSha256,issues:p.issues,...p.onlineAudit}));
  report.onlineAuditPassed=online.inventoryPassed&&report.onlineAudit.every(p=>p.status==='clean');
  if(!online.inventoryPassed)report.resolutionPassed=false;
 }catch(error){report.error=error.message;}
 try{assert.deepEqual(fingerprint(root,[...paths,policyPath]),plan.sourceFingerprint,'Source inputs changed during resolution');}catch(error){report.resolutionPassed=false;report.onlineAuditPassed=false;report.error=error.message;}
 write(destination,'security-resolution-report.json',report);return {destination,resolutionPassed:report.resolutionPassed,onlineAuditPassed:report.onlineAuditPassed,error:report.error??null,releaseReady:false};
}
if(process.argv[1]&&realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))){
 try{
  const args=process.argv.slice(2);assert.ok(!args.length||(args.length===2&&args[0]==='--resolve'),'Usage: npm run --silent audit:remediation [-- --resolve <new external directory>]');
  const report=args.length?resolveCandidate(ROOT,args[1]):makePlan();console.log(JSON.stringify(report,null,2));if(args.length&&(!report.resolutionPassed||!report.onlineAuditPassed))process.exitCode=1;
 }catch(error){console.error(error.message);process.exitCode=1;}
}
