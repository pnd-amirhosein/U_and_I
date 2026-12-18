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
// Wave two: coordinated same-major framework updates and version-scoped
// transitive pins. Do not force tar 8 into older stream-based consumers.
const angularVersion='20.3.34', cliVersion='20.3.43';
const angularNames=['common','compiler','core','forms','platform-browser'];
const angularFields=names=>Object.fromEntries(names.map(name=>[`@angular/${name}`,angularVersion]));
const shared={'cross-spawn@7':'7.1.1','source-map-js@1':'1.2.2','ws@8':'8.23.0','fast-uri@3':'3.1.9'};
const angularOverrides={...shared,'piscina@5':'5.3.2','proxy-addr@2':'2.0.8','rollup@4':'4.63.1','picomatch@2':'2.3.2','picomatch@4':'4.0.7','engine.io@6':'6.6.13','socket.io-parser@4':'4.2.7','immutable@5':'5.1.9','lodash@4':'4.18.1','flatted@3':'3.4.2','path-to-regexp@8':'8.4.0'};
const angularTarget=project=>({dependencies:angularFields([...angularNames,'router']),devDependencies:{...angularFields(['compiler-cli']),'@angular/build':cliVersion,'@angular/cli':cliVersion},overrides:{...targets[project].overrides,...angularOverrides}});
export const waveTwoTargets={
 'ensemble-ui':{devDependencies:angularFields([...angularNames,'compiler-cli']),overrides:{...targets['ensemble-ui'].overrides,...shared}},
 'ensemble-angular':angularTarget('ensemble-angular'),
 'ensemble-angular-web':angularTarget('ensemble-angular-web'),
 'ensemble-react':{...targets['ensemble-react'],overrides:{...targets['ensemble-react'].overrides,'cross-spawn@7':'7.1.1'}},
 'ensemble-vue':{...targets['ensemble-vue'],dependencies:{vue:'3.5.42'},overrides:{...targets['ensemble-vue'].overrides,'source-map-js@1':'1.2.2'}}
};
// Exact pins are minimum fixes for the reviewed snapshot, not latest-version claims.
// Scoped overrides may affect a newly introduced occurrence; verify after resolution.
const selectorName=key=>key.replace(/@\d+$/,'');
const directFields=['dependencies','devDependencies'];
// Third wave is incremental on the accepted second wave. Same-major pins
// avoid forced tar/glob/minimatch/css-what major migrations; Puppeteer is an
// explicit dev-tool migration, not a consumer dependency change.
const semverPins={'semver@6':'6.3.2','semver@7':'7.8.6'};
const bracePins={'brace-expansion@1':'1.1.21','brace-expansion@5':'5.1.4'};
const angularThird={...semverPins,'brace-expansion@1':'1.1.21','@isaacs/brace-expansion@5':'5.0.1','baseline-browser-mapping@2':'2.11.44','body-parser@1':'1.20.9','browserslist@4':'4.28.9','follow-redirects@1':'1.16.3','qs@6':'6.17.2','tmp@0':'0.2.7','minimatch@3':'3.1.5'};
export const waveThreeTargets={
 'ensemble-ui':{devDependencies:{puppeteer:'26.2.0'},overrides:{...semverPins,...bracePins,'ip-address@10':'10.7.7','moment@2':'2.31.0','postcss-selector-parser@7':'7.1.6','zod@4':'4.6.7'}},
 'ensemble-angular':{overrides:angularThird},
 'ensemble-angular-web':{overrides:angularThird},
 'ensemble-react':{dependencies:{'react-router':'7.18.5'},overrides:{...semverPins,'brace-expansion@5':'5.1.4','zod@4':'4.6.7'}},
 'ensemble-vue':{}
};
// Review-only major migrations. Never upgrade callback-based glob 7 or
// pacote's tar 7 dependency by a blanket override. Node-gyp 13.2 supports tar 8.
// Both source and destination majors are pinned so an existing replacement
// cannot silently drift on a subsequent candidate resolution.
const modernMatch={'minimatch@10':'11.0.13','minimatch@11':'11.0.13'};
const modernCss={'css-what@7':'8.1.0','css-what@8':'8.1.0'};
const modernAngular={...modernMatch,...modernCss,'glob@13':'15.0.3','glob@15':'15.0.3','node-gyp@12':'13.2.0','node-gyp@13':'13.2.0','tar@8':'8.1.9'};
export const waveFourTargets={
 'ensemble-ui':{overrides:{...modernMatch,...modernCss}},
 'ensemble-angular':{overrides:modernAngular},
 'ensemble-angular-web':{overrides:modernAngular},
 'ensemble-react':{overrides:modernMatch},
 'ensemble-vue':{}
};
const waveTargets=wave=>wave===4?waveFourTargets:wave===3?waveThreeTargets:wave===2?waveTwoTargets:targets;
// In wave four the only intentionally deferred advisory groups are the
// original legacy glob 7 and tar 7 paths. This is not a release exception.
export function deferredMajorFinding(f){return f.kind==='advisory'&&((f.name==='glob'&&f.version?.startsWith('7.'))||(f.name==='tar'&&f.version?.startsWith('7.')));}
// Confirm the actual resolved dependency edge, not just the presence of a
// tar 8 record elsewhere in the lock. A missing edge is a blocking issue.
export function majorMigrationIssues(root){
 const issues=[];
 for(const project of projects.filter(p=>p.startsWith('ensemble-angular'))){
  const packages=read(root,`${project}/package-lock.json`).packages;
  for(const [path,row] of Object.entries(packages)){
   if(!path.startsWith('node_modules/')||nameOf(path)!=='node-gyp')continue;
   let parent=path,child=null;
   for(;;){const key=(parent?parent+'/':'')+'node_modules/tar';if(packages[key]){child=packages[key];break;}if(!parent)break;const i=parent.lastIndexOf('/node_modules/');parent=i<0?'':parent.slice(0,i);}
   if(row.version!=='13.2.0'||!row.dependencies?.tar||child?.version!=='8.1.9')issues.push({project,path,version:row.version,expected:'node-gyp 13.2.0 with tar 8.1.9',actualTar:child?.version??null});
  }
 }
 return issues;
}
function directTargets(project,wave){return Object.assign({},...directFields.map(field=>waveTargets(wave)[project][field]??{}));}
// Check exact published targets before spending time resolving any lockfile.
export function publishedTargets(wave=1){
 const pins=new Set();
 function collect(fields){for(const [name,value] of Object.entries(fields??{})){if(typeof value==='string'){assert.ok(exact.test(value),'Non-exact remediation target');pins.add(`${selectorName(name)}@${value}`);}else collect(value);}}
 for(const target of Object.values(waveTargets(wave))){for(const field of directFields)collect(target[field]);collect(target.overrides);}
 return [...pins].sort();
}
export function proposedManifest(pkg,project,wave=1){
 const result=structuredClone(pkg),target=waveTargets(wave)[project];assert.ok(target,'Unknown project');
 for(const field of ['overrides',...directFields])for(const [name,value] of Object.entries(target[field]??{})){
  if(field==='overrides'&&Object.hasOwn(result[field]??{},name))assert.deepEqual(result[field][name],value,`Existing override needs manual review: ${project}/${name}`);
  if(directFields.includes(field))assert.ok(Object.hasOwn(result[field]??{},name),`Expected direct dependency: ${name}`);
  (result[field]??={})[name]=value;
 }
 return result;
}
// A retained lock can anchor a mutually exact-peer framework cohort to its
// previous version (npm 11 ERESOLVE on Angular 20.3.30 -> 20.3.34).
// Forget only stale cohort roots and their nested subtrees in the disposable
// seed. npm alone supplies replacement registry records; the original lock
// remains the basis of direct-drift checks and the complete change report.
export function refreshFrameworkSeed(lock,project,wave=1){
 const seed=structuredClone(lock),removed=[];
 if(wave!==2)return {seed,removed};
 const pins=directTargets(project,wave),roots=new Set();
 for(const [name,version] of Object.entries(pins)){
  const path=`node_modules/${name}`,old=seed.packages[path];
  if(name.startsWith('@angular/')&&old&&old.version!==version)roots.add(path);
 }
 // Vue's runtime/compiler packages move as a coordinated exact-version set.
 // Do not touch independent @vue/devtools, language-core or tsconfig packages.
 const vue=seed.packages['node_modules/vue'];
 if(pins.vue&&vue&&vue.version!==pins.vue){
  roots.add('node_modules/vue');
  for(const name of ['compiler-core','compiler-dom','compiler-sfc','compiler-ssr','reactivity','runtime-core','runtime-dom','server-renderer','shared']){
   const path=`node_modules/@vue/${name}`;
   if(seed.packages[path]?.version===vue.version)roots.add(path);
  }
 }
 for(const path of Object.keys(seed.packages).sort()){
  if([...roots].some(root=>path===root||path.startsWith(`${root}/node_modules/`))){
   removed.push({path,version:seed.packages[path].version??null});delete seed.packages[path];
  }
 }
 return {seed,removed};
}
// Only evict stale occurrences covered by the existing major-scoped pins.
// This includes nested copies; the original and the previous candidate remain
// immutable. npm must recreate every needed package record from its registry.
export function refreshScopedSeed(lock,project,wave=2){
 const seed=structuredClone(lock),removed=[],pins=waveTargets(wave)[project].overrides??{};
 const roots=Object.entries(seed.packages).filter(([path,row])=>{
  if(!path.startsWith('node_modules/')||row.link)return false;
  const pin=pins[`${row.name??nameOf(path)}@${row.version?.split('.')[0]}`];
  return typeof pin==='string'&&row.version!==pin;
 }).map(([path])=>path);
 for(const path of Object.keys(seed.packages).sort())if(roots.some(root=>path===root||path.startsWith(`${root}/node_modules/`))){
  removed.push({path,version:seed.packages[path].version??null});delete seed.packages[path];
 }
 return {seed,removed};
}

export function refreshThirdSeed(lock,project){
 const {seed,removed}=refreshScopedSeed(lock,project,3);
 const roots=Object.entries(directTargets(project,3)).filter(([name,pin])=>seed.packages[`node_modules/${name}`]&&seed.packages[`node_modules/${name}`].version!==pin).map(([name])=>`node_modules/${name}`);
 if(project==='ensemble-ui'&&roots.includes('node_modules/puppeteer')){
  // Puppeteer and its exact-version core/browser cohort are resolved together.
  for(const name of ['puppeteer-core','@puppeteer/browsers'])if(seed.packages[`node_modules/${name}`])roots.push(`node_modules/${name}`);
 }
 for(const path of Object.keys(seed.packages).sort())if(roots.some(root=>path===root||path.startsWith(`${root}/node_modules/`))){removed.push({path,version:seed.packages[path].version??null});delete seed.packages[path];}
 return {seed,removed};
}
// Retry only a complete, fingerprint-matched wave-two resolution with stale
// scoped pins. Recompute inventory and drift; the report is not authorization.
export function retrySeed(root,previous,plan=makePlan(root,2)){
 const dir=externalDirectory(root,previous,{existing:true});
 const bytes=path=>{const file=join(dir,path);assert.ok(lstatSync(file).isFile()&&!lstatSync(file).isSymbolicLink()&&realpathSync(file)===file,`Invalid retry input: ${path}`);return readFileSync(file);};
 const report=JSON.parse(bytes('security-resolution-report.json'));
 assert.equal(report.wave,2,'Retry requires wave two');assert.deepEqual(report.sourceFingerprint,plan.sourceFingerprint,'Retry source fingerprint mismatch');
 assert.ok(Array.isArray(report.stages)&&Array.isArray(report.onlineAudit)&&report.onlineAudit.length===projects.length,'Incomplete retry report');
 assert.deepEqual(JSON.parse(bytes(policyPath)),read(root,policyPath),'Retry policy mismatch');
 const inputs=new Map(),refreshes=new Map();
 for(const project of projects){
  assert.ok(report.stages.some(s=>s.project===project&&s.label==='resolve lockfile'&&s.exitCode===0&&!s.error),'Incomplete prior resolution: '+project);
  const audit=report.onlineAudit.filter(a=>a.project===project);assert.equal(audit.length,1,'Missing or duplicate prior audit: '+project);
  for(const [name,key] of [['package.json','manifestSha256'],['package-lock.json','lockSha256']]){
   const path=`${project}/${name}`,data=bytes(path);assert.equal(digest(data),audit[0][key],`Retry fingerprint mismatch: ${path}`);inputs.set(path,data);
  }
  const pkg=JSON.parse(inputs.get(`${project}/package.json`)),lock=JSON.parse(inputs.get(`${project}/package-lock.json`));
  assert.deepEqual(pkg,proposedManifest(read(root,`${project}/package.json`),project,2),'Retry manifest differs from plan: '+project);
  assert.deepEqual(directDrift(read(root,`${project}/package-lock.json`),lock,pkg,project,2),[],'Unexpected retry direct drift: '+project);
  refreshes.set(project,refreshScopedSeed(lock,project));
 }
 const inventory=inspectDependencies(dir),issues=targetIssues(inventory,2);
 assert.ok(inventory.inventoryPassed&&!inventory.findings.some(f=>!['advisory','lifecycle-review'].includes(f.kind)),'Retry inventory invalid');
 assert.ok(issues.length&&issues.every(i=>Object.entries(waveTwoTargets[i.project].overrides).some(([key,pin])=>key===`${i.name}@${i.expected.split('.')[0]}`&&pin===i.expected)&&Array.isArray(i.actual)&&i.actual.length&&i.actual.filter(a=>a.version!==i.expected).every(a=>refreshes.get(i.project).removed.some(r=>r.path===a.path&&r.version===a.version))),'Retry requires only stale scoped target issues');
 const affected=projects.filter(p=>refreshes.get(p).removed.length);
 assert.ok(affected.length,'No scoped records to refresh');
 return {dir,inputs,refreshes,affected,previousFingerprint:fingerprint(dir,paths)};
}
export function resolutionArgs(npmCli,wave=1){
 assert.ok(npmCli&&/[/\\]npm-cli\.js$/i.test(npmCli),'Run through npm run audit:remediation');
 return [npmCli,'install','--package-lock-only','--package-lock=true','--lockfile-version=3','--install-links=false','--audit=false','--fund=false','--strict-peer-deps','--force=false','--legacy-peer-deps=false','--include=dev','--include=optional','--include=peer',...(wave>=3?['--engine-strict=true']:[]),...registryFlags];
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
export function directDrift(before,after,pkg,project,wave=1){
 const names=new Set(['dependencies','devDependencies','optionalDependencies','peerDependencies'].flatMap(field=>Object.keys(pkg[field]??{})));
 return [...names].filter(name=>name!=='@ilecy/ensemble-ui'&&!Object.hasOwn(directTargets(project,wave),name)).flatMap(name=>{
  const path=`node_modules/${name}`,a=before.packages[path],b=after.packages[path];
  return a?.version===b?.version&&a?.resolved===b?.resolved&&(!a?.integrity||a.integrity===b?.integrity)?[]:[{name,before:a?.version??null,after:b?.version??null}];
 });
}
export function targetIssues(candidate,wave=1) {
 const issues=[];
 for(const row of candidate.projects){
  const expected=row.project==='ensemble-ui'?{postcss:'8.5.26'}:row.project.startsWith('ensemble-angular')?{vite:'7.3.8',postcss:'8.5.26'}:{vite:'8.2.6',rolldown:'1.2.18'};
  for(const [name,version] of Object.entries(expected)){
   const rows=row.entries.filter(e=>e.name===name);
   if(!rows.length||rows.some(e=>e.version!==version))issues.push({project:row.project,name,expected:version,actual:rows.map(e=>({path:e.path,version:e.version}))});
  }
  if(wave>=2){
   for(const [name,version] of Object.entries({...directTargets(row.project,2),...(wave>=3?directTargets(row.project,3):{}),...directTargets(row.project,wave)})){
    const direct=row.entries.find(e=>e.path===`node_modules/${name}`);
    if(direct?.version!==version)issues.push({project:row.project,name,expected:version,actual:direct?.version??null});
   }
   for(const [key,version] of Object.entries({...waveTwoTargets[row.project].overrides,...(wave>=3?waveThreeTargets[row.project].overrides:{}),...waveTargets(wave)[row.project].overrides})){
    const match=/^(.*)@(\d+)$/.exec(key);if(!match)continue;
    const [,name,major]=match;
    const rows=row.entries.filter(e=>e.name===name&&e.version?.split('.')[0]===major);
    // Parent upgrades may remove a package entirely. Removed occurrences are fine.
    if(rows.some(e=>e.version!==version))issues.push({project:row.project,name,expected:version,actual:rows.map(e=>({path:e.path,version:e.version}))});
   }
  }
  if(wave===4){
   const allowed={minimatch:['3.1.5','11.0.13'],glob:['7.2.3','15.0.3'],'css-what':['8.1.0'],'node-gyp':['13.2.0'],tar:['7.5.24','8.1.9']};
   for(const e of row.entries)if(allowed[e.name]&&!allowed[e.name].includes(e.version))issues.push({project:row.project,name:e.name,expected:allowed[e.name],actual:[{path:e.path,version:e.version}]});
  }
 }return issues;
}
export function linkedProducerIssues(root){
 const producer=read(root,'ensemble-ui/package.json');
 const issues=[];
 for(const project of projects.slice(1)){
  const lock=read(root,`${project}/package-lock.json`),local=lock.packages?.['../ensemble-ui'];
  for(const field of ['version','dependencies','devDependencies','peerDependencies','peerDependenciesMeta','engines']){
   if(!local||JSON.stringify(local[field])!==JSON.stringify(producer[field])){
    // Compare dictionaries without treating npm's key ordering as drift.
    const sort=value=>Array.isArray(value)?value.map(sort):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sort(value[key])])):value;
    if(!local||JSON.stringify(sort(local[field]))!==JSON.stringify(sort(producer[field])))issues.push({project,field,reason:'Local producer snapshot differs from proposed producer manifest'});
   }
  }
 }
 return issues;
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
export function makePlan(root=ROOT,wave=1){
 const inventory=inspectDependencies(root);
 assert.ok(inventory.inventoryPassed,'Source inventory invalid');
 return {schema:1,wave,sourceVersion:inventory.sourceVersion,sourceFingerprint:fingerprint(root,[...paths,policyPath]),registry,targets:waveTargets(wave),findings:inventory.findings,lifecycle:lifecycleEvidence(root,inventory),releaseReady:false,scope:'Proposed exact pins and scoped overrides; no package resolution, approval, install or release authorization until explicitly executed and reviewed.'};
}
export function resolveCandidate(root,output,{run=spawnSync,npmCli=process.env.npm_execpath,wave=1,previous=null}={}){
 assert.ok([1,2,3,4].includes(wave),'Unknown remediation wave');
 const plan=makePlan(root,wave),args=resolutionArgs(npmCli,wave),destination=externalDirectory(root,output),stages=[],changes=[],drift=[];
 assert.ok(!previous||wave===2,'Retry requires wave two');
 const retry=previous?retrySeed(root,previous,plan):null;
 if(retry)assert.ok(!inside(retry.dir,destination)&&!inside(destination,retry.dir),'Retry output must be separate from previous candidate');
 mkdirSync(destination);const report={...plan,scope:'Isolated lockfile-only resolution, no lifecycle execution or installation. Review all manifest/lock changes and validate fresh installs separately.',stages,changes,seedRefreshes:[],directDrift:drift,resolutionPassed:false,onlineAuditPassed:false};
 if(retry)report.retry={previousFingerprint:retry.previousFingerprint,resolvedProjects:retry.affected,reusedProjects:projects.filter(p=>!retry.affected.includes(p))};
 function invoke(project,label,args){
  const r=run(process.execPath,args,{cwd:join(destination,project),encoding:'utf8',timeout:180000,maxBuffer:32*1024*1024,windowsHide:true,shell:false});
  stages.push({project,label,exitCode:r.status??null,error:r.error?.code??null,stdout:r.stdout??'',stderr:r.stderr??''});
  assert.ok(r.status===0&&!r.error&&!r.signal,`${project}: ${label} failed (${r.error?.code??r.signal??r.status})${!r.stdout&&!r.stderr?'; no npm output captured; inspect npm debug log':''}`);return r.stdout;
 }
 try{
  for(const project of projects){mkdirSync(join(destination,project));if(retry){for(const name of ['package.json','package-lock.json'])writeFileSync(join(destination,project,name),retry.inputs.get(`${project}/${name}`));}else{write(destination,`${project}/package.json`,proposedManifest(read(root,`${project}/package.json`),project,wave));write(destination,`${project}/package-lock.json`,read(root,`${project}/package-lock.json`));}}
  mkdirSync(join(destination,dirname(policyPath)),{recursive:true});write(destination,policyPath,read(root,policyPath));
  const retrySpecs=retry?new Set(retry.affected.flatMap(project=>{const lock=JSON.parse(retry.inputs.get(`${project}/package-lock.json`));return retry.refreshes.get(project).removed.flatMap(row=>{
   const entry=lock.packages[row.path];
   const name=entry.name??nameOf(row.path),pin=waveTwoTargets[project].overrides[`${name}@${row.version?.split('.')[0]}`];
   return typeof pin==='string'?[`${name}@${pin}`]:[];
  });})):null;
  const specs=publishedTargets(wave).filter(spec=>!retrySpecs||retrySpecs.has(spec)),registryMetadata=new Map();
  // Wave three collects every target result before touching any lock seed.
  // An unavailable or malformed registry response is never a successful check.
  if(wave>=3)report.registryPreflight={targets:specs,passed:[],failed:[]};
  for(const spec of specs){
   try{
    const i=spec.lastIndexOf('@'),name=spec.slice(0,i),version=spec.slice(i+1);
    const data=JSON.parse(invoke('ensemble-ui',`verify published target ${spec}`,[npmCli,'view',spec,'version','dist','--json',...registryFlags]));
    const tarball=`${registry}${name}/-/${name.split('/').at(-1)}-${version}.tgz`;
    validateIntegrityMetadata({version,resolved:tarball},data);
    registryMetadata.set(spec,{integrity:data.dist.integrity,resolved:tarball});
    if(wave>=3)report.registryPreflight.passed.push(spec);
   }catch(error){
    if(wave<3)throw error;
    report.registryPreflight.failed.push({spec,error:error.message});
   }
  }
  if(wave>=3&&report.registryPreflight.failed.length)throw Error(`Registry preflight failed: ${report.registryPreflight.failed.map(f=>f.spec).join(', ')}; inspect registryPreflight and stages`);
  for(const project of projects){
   const lockPath=`${project}/package-lock.json`,before=read(root,lockPath);
   if(retry&&!retry.affected.includes(project)){
    const after=read(destination,lockPath),pkg=read(destination,`${project}/package.json`);
    changes.push({project,rows:lockChanges(before,after)});drift.push(...directDrift(before,after,pkg,project,wave).map(row=>({project,...row})));
    continue;
   }
   if(wave===4&&project==='ensemble-vue'){
    // No target or producer manifest change during resolution. Preserve Vue's
    // exact source bytes, then still include it in the five-project audit.
    for(const name of ['package.json','package-lock.json'])writeFileSync(join(destination,project,name),readFileSync(join(root,project,name)));
    changes.push({project,rows:[]});report.reusedProjects=[project];continue;
   }
   const {seed:working,removed}=retry?retry.refreshes.get(project):wave===4?refreshScopedSeed(read(destination,lockPath),project,4):wave===3?refreshThirdSeed(read(destination,lockPath),project):refreshFrameworkSeed(read(destination,lockPath),project,wave);
   if(removed.length)report.seedRefreshes.push({project,removed});
   for(const finding of plan.findings.filter(f=>f.project===project&&f.kind==='missing-or-invalid-integrity')){
    const row=working.packages[finding.path];if(!row)continue; // npm resolves an evicted record anew
    const name=row.name??nameOf(finding.path);
    assert.ok(/^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name)&&exact.test(row.version),'Invalid registry identity');
    row.integrity=validateIntegrityMetadata(row,JSON.parse(invoke(project,`registry metadata ${name}@${row.version}`,[npmCli,'view',`${name}@${row.version}`,'version','dist','--json',...registryFlags])));
   }
   write(destination,lockPath,working);
   invoke(project,'resolve lockfile',args);
   const after=read(destination,lockPath),pkg=read(destination,`${project}/package.json`);
   assert.deepEqual(pkg,proposedManifest(read(root,`${project}/package.json`),project,wave),'Unexpected manifest mutation');
   changes.push({project,rows:lockChanges(before,after)});drift.push(...directDrift(before,after,pkg,project,wave).map(row=>({project,...row})));
   assert.ok(!lstatSync(join(destination,project,'node_modules'),{throwIfNoEntry:false}),'Unexpected installation directory');
  }
  const candidate=inspectDependencies(destination);report.candidateFindings=candidate.findings;report.inventoryPassed=candidate.inventoryPassed;report.targetIssues=targetIssues(candidate,wave);
  if(wave>=3)report.linkedProducerIssues=linkedProducerIssues(destination);
  if(wave===4){report.majorMigrationIssues=majorMigrationIssues(destination);report.compatibilityValidationRequired=true;report.deferredFindings=candidate.findings.filter(deferredMajorFinding);
   report.targetMetadataIssues=candidate.projects.flatMap(p=>p.entries.flatMap(e=>{const m=registryMetadata.get(`${e.name}@${e.version}`);return m&&(e.integrity!==m.integrity||e.resolved!==m.resolved)?[{project:p.project,path:e.path,name:e.name,version:e.version,reason:"Registry metadata mismatch"}]:[];}));
   const oldDeferred=plan.findings.filter(deferredMajorFinding);
   report.deferredIncreases=report.deferredFindings.filter(f=>!oldDeferred.some(o=>o.project===f.project&&o.path===f.path&&o.id===f.id&&o.version===f.version));}
  // Partial remediation is explicitly scoped: preserve all findings, but allow
  // unrelated advisories (notably tar) to survive in a review-only candidate.
  const selected=new Set([...Object.values(waveTwoTargets).flatMap(t=>Object.keys(t.overrides).map(selectorName)),...Object.keys(angularFields([...angularNames,'router','compiler-cli'])),'vue','@vue/server-renderer']);
  const thirdSelected=new Set([...Object.values(waveThreeTargets).flatMap(t=>Object.keys(t.overrides??{}).map(selectorName)), 'react-router','basic-ftp','extract-zip']);
  // minimatch 10 cannot be made safe by the 3.x pin; keep that separate major migration visible.
  const blocking=candidate.findings.filter(f=>f.kind!=='lifecycle-review'&&(wave===4?!deferredMajorFinding(f):wave===1||f.kind!=='advisory'||selected.has(f.name)||(wave===3&&thirdSelected.has(f.name)&&!(f.name==='minimatch'&&!f.version.startsWith('3.')))));
  report.blockingFindings=blocking;
  report.resolutionPassed=candidate.inventoryPassed&&!blocking.length&&!drift.length&&!report.targetIssues.length&&!(report.linkedProducerIssues?.length)&&!(report.majorMigrationIssues?.length)&&!(report.targetMetadataIssues?.length)&&!(report.deferredIncreases?.length);
  if(!report.resolutionPassed){report.error='Candidate requires further remediation or direct-dependency review';if(wave===1)throw Error(report.error);}
  const online=inspectDependencies(destination,{online:true,npmCli,offline:false,run:(exe,args,opts)=>run(exe,[...args,...registryFlags],opts)});
  report.onlineAudit=online.projects.map(p=>({project:p.project,manifestSha256:p.manifestSha256,lockSha256:p.lockSha256,issues:p.issues,...p.onlineAudit}));
  report.onlineAuditPassed=online.inventoryPassed&&report.onlineAudit.every(p=>p.status==='clean');
  if(!online.inventoryPassed)report.resolutionPassed=false;
 }catch(error){report.error=error.message;}
 try{assert.deepEqual(fingerprint(root,[...paths,policyPath]),plan.sourceFingerprint,'Source inputs changed during resolution');if(retry)assert.deepEqual(fingerprint(retry.dir,paths),retry.previousFingerprint,'Previous candidate changed during retry');}catch(error){report.resolutionPassed=false;report.onlineAuditPassed=false;report.error=error.message;}
 write(destination,'security-resolution-report.json',report);return {destination,resolutionPassed:report.resolutionPassed,onlineAuditPassed:report.onlineAuditPassed,error:report.error??null,releaseReady:false};
}
if(process.argv[1]&&realpathSync(process.argv[1])===realpathSync(fileURLToPath(import.meta.url))){
 try{
  const args=process.argv.slice(2);if(args[0]==='--prepare-trial'){assert.ok(args.length===3||(args.length===4&&['--install','--online'].includes(args[3])),'Usage: --prepare-trial <candidate> <new directory> [--install | --online]');import('./security-trial.mjs').then(({prepareTrial})=>{const trial=prepareTrial(ROOT,args[1],args[2],{install:args.length===4,online:args[3]==='--online'});console.log(JSON.stringify(trial,null,2));if(trial.error)process.exitCode=1;}).catch(error=>{console.error(error.message);process.exitCode=1;});}else{assert.ok(!args.length||(args.length===1&&['--wave2','--wave3','--wave4'].includes(args[0]))||(args.length===2&&['--resolve','--resolve-wave2','--resolve-wave3','--resolve-wave4'].includes(args[0]))||(args.length===3&&args[0]==='--retry-wave2'),'Usage: npm run --silent audit:remediation [-- --wave2 | --wave3 | --wave4 | --resolve <new external directory> | --resolve-wave2 <new external directory> | --resolve-wave3 <new external directory> | --resolve-wave4 <new external directory> | --retry-wave2 <previous candidate> <new external directory>]' );
  const wave=args[0]?.includes('wave4')?4:args[0]?.includes('wave3')?3:args[0]?.includes('wave2')?2:1;const report=args.length===3?resolveCandidate(ROOT,args[2],{wave,previous:args[1]}):args.length===2?resolveCandidate(ROOT,args[1],{wave}):makePlan(ROOT,wave);console.log(JSON.stringify(report,null,2));if(args.length>=2&&(!report.resolutionPassed||!report.onlineAuditPassed))process.exitCode=1;}
 }catch(error){console.error(error.message);process.exitCode=1;}
}
