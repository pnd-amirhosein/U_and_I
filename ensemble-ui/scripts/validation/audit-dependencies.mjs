import { validPublicationIdentity } from '../_shared/publication-policy.mjs';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const projects = ['ensemble-ui', 'ensemble-angular', 'ensemble-angular-web', 'ensemble-react', 'ensemble-vue'];
const fields = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'peerDependenciesMeta'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(k => [k, stable(value[k])])) : value;
const equal = (a,b) => JSON.stringify(stable(a ?? {})) === JSON.stringify(stable(b ?? {}));
const nameOf = path => path.split('node_modules/').at(-1);
const validSri = value => typeof value === 'string' && value.split(/\s+/).some(s => /^sha512-[A-Za-z0-9+/]{86}==$/.test(s) || /^sha1-[A-Za-z0-9+/]{27}=$/.test(s));
const versionParts = v => /^\d+\.\d+\.\d+$/.test(v ?? '') ? v.split('.').map(Number) : null;
function compare(a,b) { for(let i=0;i<3;i++) if(a[i]!==b[i]) return Math.sign(a[i]-b[i]); return 0; }
function matches(version, range) {
  const parts=versionParts(version); if(!parts) return false;
  return (!range.min || compare(parts,versionParts(range.min))>=0) && (!range.maxExclusive || compare(parts,versionParts(range.maxExclusive))<0);
}
// The upstream Vite 8 patch relies on Rolldown's native binary fix. Do not
// treat a patched Vite version alone as evidence of a patched dependency tree.
function lockedChild(packages, parent, name) {
  for(let base=parent;;){
    const key=(base?base+'/':'')+'node_modules/'+name;
    if(packages[key])return {path:key,row:packages[key]};
    if(!base) return null;
    const i=base.lastIndexOf('/node_modules/');base=i<0?'':base.slice(0,i);
  }
}
export function inspectViteRolldown(packages) {
  const findings=[];
  for(const [path,row] of Object.entries(packages)) {
    if(!path.startsWith('node_modules/')||nameOf(path)!=='vite')continue;
    const v=versionParts(row.version);if(!v||v[0]!==8)continue;
    const min=v[1]===2&&v[2]>=5||v[1]===3&&v[2]>=7?'1.2.18':v[1]===1&&v[2]>=7?'1.1.7':null;
    if(!min)continue;
    const child=lockedChild(packages,path,'rolldown'),cv=versionParts(child?.row.version);
    if(!cv||compare(cv,versionParts(min))<0) {findings.push({kind:'vite-rolldown-review',path,version:row.version,minimum:min,actual:child?.row.version??null});continue;}
    const bindings=Object.entries(child.row.optionalDependencies??{}).filter(([name])=>name.startsWith('@rolldown/binding-'));
    if(!bindings.length)findings.push({kind:'vite-rolldown-binding-review',path:child.path,expected:child.row.version,reason:'Missing native binding inventory'});
    for(const [name,version] of bindings) {
      const binding=lockedChild(packages,child.path,name);
      if(!binding||binding.row.version!==child.row.version||version!==child.row.version)findings.push({kind:'vite-rolldown-binding-review',path:binding?.path??child.path,name,version:binding?.row.version??null,expected:child.row.version});
    }
  }return findings;
}
export function inspectProject(root, project, policy) {
  const dir=join(root,project), manifestBytes=readFileSync(join(dir,'package.json')), lockBytes=readFileSync(join(dir,'package-lock.json'));
  const pkg=JSON.parse(manifestBytes), lock=JSON.parse(lockBytes), header=lock.packages?.[''];
  const issues=[], findings=[], entries=[], localEntries=[];
  if(lock.lockfileVersion!==3 || !header || lock.name!==pkg.name || header.name!==pkg.name || lock.version!==pkg.version || header.version!==pkg.version) issues.push('Lockfile header or format mismatch');
  for(const key of fields) if(!equal(pkg[key],header?.[key])) findings.push({kind:'manifest-drift',field:key,manifest:pkg[key]??{},locked:header?.[key]??{}});
  for(const [path,row] of Object.entries(lock.packages??{})) {
    if(!path) continue;
    if(!row || typeof row!=='object') {issues.push(`Invalid entry: ${path}`);continue;}
    if(row.link===true || !path.startsWith('node_modules/')) {
      localEntries.push({path,target:row.resolved??null,link:row.link===true,version:row.version??null});
      if(path!=='../ensemble-ui' && !(path==='node_modules/@ilecy/ensemble-ui' && row.link===true && row.resolved==='../ensemble-ui')) findings.push({kind:'local-reference-review',path,target:row.resolved??null});
      continue;
    }
    const name=row.name??nameOf(path), entry={path,name,version:row.version??null,resolved:row.resolved??null,integrity:row.integrity??null,devOnly:row.dev===true,optional:row.optional===true,peer:row.peer===true,installScript:row.hasInstallScript===true,license:row.license??null};
    entries.push(entry);
    if(!row.version) issues.push(`Missing version: ${path}`);
    if(!validSri(row.integrity)) findings.push({kind:'missing-or-invalid-integrity',path,version:entry.version});
    let registryOk=false;
    try { const url=new URL(row.resolved); registryOk=url.protocol==='https:' && url.host==='registry.npmjs.org' && !url.username && !url.password && !url.search && !url.hash; } catch {}
    if(!registryOk) findings.push({kind:'resolution-review',path,resolved:row.resolved??null});
    for(const advisory of policy.advisories) if(advisory.name===name && advisory.ranges.some(range=>matches(entry.version,range))) findings.push({kind:'advisory',path,name,version:entry.version,id:advisory.id,severity:advisory.severity,url:advisory.url,devOnly:entry.devOnly});
    if(policy.advisories.some(a=>a.name===name) && !versionParts(entry.version)) findings.push({kind:'advisory-version-review',path,version:entry.version});
  }
  findings.push(...inspectViteRolldown(lock.packages??{}));
  const direct=fields.slice(0,4).flatMap(field=>Object.entries(pkg[field]??{}).map(([name,requested])=>({field,name,requested,locked:lock.packages?.[`node_modules/${name}`]?.version??null,local:lock.packages?.[`node_modules/${name}`]?.link===true,optionalPeer:field==='peerDependencies' && pkg.peerDependenciesMeta?.[name]?.optional===true})));
  const lifecycle=entries.filter(row=>row.installScript).map(({path,name,version,integrity,devOnly})=>({path,name,version,integrity,devOnly}));
  const approved=policy.lifecycleApprovals?.[project]??[];
  for(const row of lifecycle) if(!approved.some(a=>a.path===row.path && a.version===row.version && a.integrity===row.integrity && typeof a.evidence==='string' && a.evidence.trim())) findings.push({kind:'lifecycle-review',path:row.path,version:row.version});
  if(project==='ensemble-ui' && (!validPublicationIdentity(pkg) || pkg.scripts?.prepublishOnly!=='npm run verify:licenses && npm run verify:security')) issues.push('Private package or publication guards missing');
  return {project,manifestSha256:hash(manifestBytes),lockSha256:hash(lockBytes),version:pkg.version,issues,findings,direct,localEntries,lifecycle,entries,counts:{lockEntries:entries.length+localEntries.length,registryEntries:entries.length,devOnly:entries.filter(e=>e.devOnly).length,nonDev:entries.filter(e=>!e.devOnly).length,localEntries:localEntries.length,installScripts:lifecycle.length}};
}
export function parseAuditResult(result) {
  let data; try { data=JSON.parse(result.stdout??''); } catch { return {status:'unavailable',reason:result.error?.code??'invalid-json',exitCode:result.status??null}; }
  const counts=data?.metadata?.vulnerabilities, keys=['info','low','moderate','high','critical'];
  const valid=counts && [...keys,'total'].every(k=>Number.isSafeInteger(counts[k])&&counts[k]>=0) && keys.reduce((s,k)=>s+counts[k],0)===counts.total;
  const rows=data?.vulnerabilities;
  if(result.error || result.signal || data?.error || data?.auditReportVersion!==2 || !valid || !rows || typeof rows!=='object' || Array.isArray(rows) || Object.keys(rows).length!==counts.total || !Object.values(rows).every(row=>row && keys.includes(row.severity) && Array.isArray(row.nodes) && Array.isArray(row.via)) || keys.some(k=>Object.values(rows).filter(r=>r.severity===k).length!==counts[k]) || ![0,1].includes(result.status) || (counts.total===0 && result.status!==0)) return {status:'unavailable',reason:result.error?.code??data?.error?.code??'incomplete-or-inconsistent-audit',exitCode:result.status??null};
  return {status:counts.total?'findings':'clean',exitCode:result.status,counts,vulnerabilities:rows};
}
export function auditCommand(npmCli) {
  if(!npmCli || !/[/\\]npm-cli\.js$/i.test(npmCli)) throw Error('Run online audit through npm run, using the npm CLI');
  return [npmCli,'audit','--json','--package-lock-only','--ignore-scripts','--include=dev','--include=optional','--include=peer','--audit-level=low','--offline=false','--prefer-offline=false','--prefer-online=true','--fetch-retries=0','--fetch-timeout=30000','--loglevel=notice'];
}
export function inspectDependencies(root=ROOT,{online=false,run=spawnSync,npmCli=process.env.npm_execpath,offline=/^(true|1)$/i.test(process.env.npm_config_offline??process.env.NPM_CONFIG_OFFLINE??'')}={}) {
  const policy=JSON.parse(readFileSync(join(root,'ensemble-ui/scripts/validation/dependency-policy.json'),'utf8'));
  if(policy.schema!==1 || !Array.isArray(policy.advisories) || !policy.advisories.length || policy.advisories.some(a=>!a.id || !a.name || !Array.isArray(a.ranges) || !a.ranges.length || a.ranges.some(r=>(!r.min&&!r.maxExclusive)||(r.min&&!versionParts(r.min))||(r.maxExclusive&&!versionParts(r.maxExclusive))))) throw Error('Unsupported or empty dependency policy');
  const skippedProjects=projects.slice(1).filter(project=>!existsSync(join(root,project)));
  const inventory=projects.filter(project=>!skippedProjects.includes(project)).map(project=>inspectProject(root,project,policy));
  for(const row of inventory) {
    row.onlineAudit={status:'not-run'};
    if(online) {
      try { if(offline) throw Error('Offline npm configuration cannot provide live audit evidence'); row.onlineAudit=parseAuditResult(run(process.execPath,auditCommand(npmCli),{cwd:join(root,row.project),encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024,windowsHide:true,shell:false})); }
      catch(error) { row.onlineAudit={status:'unavailable',reason:error.message}; }
      const after=inspectProject(root,row.project,policy);
      if(after.manifestSha256!==row.manifestSha256 || after.lockSha256!==row.lockSha256) row.issues.push('Inputs changed during audit');
    }
  }
  const inventoryPassed=inventory.every(r=>!r.issues.length), findings=inventory.flatMap(r=>r.findings.map(f=>({project:r.project,...f})));
  const producer = inventory[0];
  const reviewed = policy.producerRelease?.reviewedWithoutExecution ?? [];
  const allowed = f => f.kind === 'lifecycle-review' && producer.lifecycle.some(row =>
    row.path === f.path && reviewed.some(r => r.path === row.path && r.version === row.version && r.integrity === row.integrity));
  const producerBlockers = producer.findings.filter(f => !allowed(f));
  const producerReleaseReady = Boolean(policy.producerRelease) && producer.issues.length === 0 &&
    producerBlockers.length === 0 && producer.onlineAudit.status === 'clean';
  return {schema:1,producerReleaseReady,producerBlockers,sourceVersion:inventory[0].version,checkedAt:new Date().toISOString(),skippedProjects, fullWorkspaceChecked:skippedProjects.length===0,scope:'Checked available source lockfiles; selected public advisory matches, not an exhaustive offline vulnerability scan. Non-dev lock flags do not prove bundled-code reachability. Online npm audit is registry-dependent; no installed-code, signature or license certification.',inventoryPassed,releaseReady:skippedProjects.length===0&&inventoryPassed&&!findings.length&&inventory.every(r=>r.onlineAudit.status==='clean'),onlineRequested:online,findings,projects:inventory};
}
if(process.argv[1] && realpathSync(resolve(process.argv[1]))===realpathSync(fileURLToPath(import.meta.url))) {
  try {
    const args=process.argv.slice(2);
    if(args.length>1 || (args.length&&!['--online','--release'].includes(args[0]))) throw Error('Usage: audit-dependencies.mjs [--online|--release]');
    const report=inspectDependencies(ROOT,{online:args.length>0});
    console.log(JSON.stringify(report,null,2));
    if(!report.inventoryPassed || (args[0]==='--online' && report.projects.some(r=>r.onlineAudit.status!=='clean')) || (args[0]==='--release' && !report.producerReleaseReady)) process.exitCode=1;
  } catch(error) { console.error(error.message);process.exitCode=1; }
}
