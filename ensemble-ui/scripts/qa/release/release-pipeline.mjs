import { validPublicationIdentity } from '../../_shared/publication-policy.mjs';
// Orchestrates the existing quality runner; never publishes or rewrites baselines.
import assert from 'node:assert/strict';
import {existsSync,lstatSync,mkdirSync,readFileSync,realpathSync,readdirSync,writeFileSync,unlinkSync,openSync,closeSync,rmSync} from 'node:fs';
import {join,resolve,dirname,basename,delimiter} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseQualityArgs,qualityPlan} from '../quality/quality-plan.mjs';
import {digest,inside,packFingerprint,assertFingerprint} from '../quality/quality-provenance.mjs';
import {latestCheckpoint,workspaceFingerprint} from '../quality/quality-checkpoints.mjs';
import {originalFingerprint,copyWorkspace,externalDirectory} from './release-workspace.mjs';
import {releaseEnvironment} from './release-environment.mjs';
import {verifyTarball} from './release-artifact.mjs';
import {inspectReferences} from './candidate-readiness.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),repo=resolve(root,'..');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const write=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx'});
export function parseReleaseArgs(args){
    const action=args[0]??'plan';assert.ok(['plan','start','resume'].includes(action),'Expected plan, start or resume');
    const result={action,scope:'core',online:false,allowInstallScripts:false};const seen=new Set();
    for(let i=1;i<args.length;i++){
        const a=args[i];assert.ok(!seen.has(a),`Duplicate option: ${a}`);seen.add(a);
        if(a==='--online'||a==='--allow-install-scripts')result[a==='--online'?'online':'allowInstallScripts']=true;
        else{const k={'--output':'output','--scope':'scope','--visual-baseline':'visualBaseline','--performance-reference':'performanceReference','--manual-review':'manualReview'}[a];assert.ok(k,`Unknown release option: ${a}`);const v=args[++i];assert.ok(v&&!v.startsWith('--'),`Missing ${a}`);result[k]=k==='scope'?v:resolve(v);}
    }
    if(action==='resume'){assert.ok(result.output&&seen.size===1,'Resume accepts only --output; original options are retained');return result;}
    assert.ok(['core','full'].includes(result.scope),'Expected core or full');
    if(action==='start'){assert.ok(result.output,'Start requires --output <new directory>');assert.ok(result.allowInstallScripts,'Start runs locked npm ci; explicitly pass --allow-install-scripts after reviewing the dependency lifecycle risks');}
    for(const k of ['visualBaseline','performanceReference','manualReview'])assert.equal(!!result[k],result.scope==='full',`${k}: required only for full scope`);
    return result;
}
function run(npm,args,cwd,env,timeout=120000){return spawnSync(process.execPath,[npm,...args],{cwd,env,encoding:'utf8',timeout,maxBuffer:64*1024*1024,windowsHide:true,shell:false});}
function requireSuccess(r,label){assert.ok(!r.error&&r.status===0&&!r.signal,`${label} failed (${r.error?.code??r.signal??r.status})`);return r.stdout;}
function normalizedEnv(o,workspace){
    const env={...process.env};
    for(const k of Object.keys(env)){
        if(/^PATH$/i.test(k))env[k]=env[k].split(delimiter).filter(p=>p&&!inside(repo,resolve(p))).join(delimiter);
        if(/^(NODE_PATH|npm_config_prefix|npm_config_local_prefix|npm_config_global|npm_config_workspace|npm_config_workspaces|npm_config_omit|npm_config_production|npm_config_offline|npm_config_ignore_scripts|npm_config_include|INIT_CWD)$/i.test(k))delete env[k];
    }
    return {...env,EUI_RELEASE_WORKSPACE:workspace,PUPPETEER_SKIP_DOWNLOAD:'true',PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1',npm_config_offline:o.online?'false':'true',npm_config_ignore_scripts:'false',npm_config_include:'dev',NODE_ENV:'development',NO_COLOR:'1'};
}
function qualityOptions(o,output,resume){return ['--scope',o.scope,'--install',...(o.online?['--online']:[]),resume?'--resume':'--checkpoint','--output',output,...(o.scope==='full'?['--visual-baseline',o.visualBaseline,'--performance-reference',o.performanceReference,'--manual-review',o.manualReview]:[])];}
function preflight(o,npm){
    const env=normalizedEnv(o,'');const pkg=read(join(root,'package.json'));const [major,minor]=process.versions.node.split('.').map(Number);
    assert.ok((major===20&&minor>=19)||(major===22&&minor>=12)||major>=24,`Unsupported Node ${process.version} for ${pkg.engines.node}`);
    assert.ok(validPublicationIdentity(pkg),'Invalid producer publication identity');
    const version=requireSuccess(run(npm,['--version'],root,env),'npm version').trim();
    const registry=requireSuccess(run(npm,['config','get','registry'],root,env),'Registry configuration').trim(),url=new URL(registry);assert.ok(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash,'Expected HTTPS registry without credentials in URL');
    const cache=requireSuccess(run(npm,['config','get','cache'],root,env),'Cache configuration').trim();
    for(const name of ['HubotSans[slnt,wdth,wght].woff2']){const b=readFileSync(join(root,'src','fonts',name));assert.ok(b.length>=48&&b.toString('ascii',0,4)==='wOF2',`Missing or invalid font ${name}`);}
    assert.ok(readdirSync(join(root,'src','fonts'),{withFileTypes:true}).every(e=>e.isFile()&&['HubotSans[slnt,wdth,wght].woff2','YekanBakhNoEn-VF.woff2'].includes(e.name)),'Unreviewed source font entry');
    let references=null;
    if(o.scope==='full'){
        references=inspectReferences(o,pkg.version);
        assert.equal(references.visual.status,'validated',`Visual reference: ${references.visual.reason??references.visual.status}`);
        assert.equal(references.performance.status,'validated',`Performance reference: ${references.performance.reason??references.performance.status}`);
        assert.equal(references.manual.passed,true,`Manual review: ${references.manual.reason??references.manual.status}`);
        assert.deepEqual(references.issues,[],'Reference environment differs; retain prior approvals and review the actual environment');
        releaseEnvironment('full',npm);
    }
    return {node:process.version,npm:version,registryOrigin:url.origin,configurationSha256:digest(JSON.stringify([registry,cache])),cachePresent:existsSync(cache),online:o.online,cacheCompletenessVerified:false,localBuildToolsCheckScheduled:true,fullBrowserExecutablesChecked:o.scope==='full',browserLaunchVerified:false,...(references?{references}: {})};
}
function nextAttempt(output){const dir=join(output,'runs');mkdirSync(dir,{recursive:true});assert.ok(!lstatSync(dir).isSymbolicLink(),'Invalid run directory');let i=1;while(existsSync(join(dir,String(i))))i++;const dest=join(dir,String(i));mkdirSync(dest);return dest;}
function recordResult(attempt,name,result){for(const k of ['stdout','stderr'])writeFileSync(join(attempt,`${name}.${k}.log`),result[k]??'',{flag:'wx'});return {exitCode:result.status??null,signal:result.signal??null,error:result.error?.code??null};}
function jsonGate(attempt,name,r,version,flag){const execution=recordResult(attempt,name,r);const data=JSON.parse(r.stdout??'');assert.ok(!r.error&&!r.signal&&[0,1].includes(r.status)&&data.sourceVersion===version&&data[flag]===true,`${name} integrity verification failed`);return {execution,data};}
export function gateDecision(scope,online,quality,licenses,security,distribution,contracts,compatibility){
    assert.ok(quality.passed&&distribution.passed&&contracts.passed&&licenses.integrityPassed&&security.inventoryPassed,'Mandatory structural gates failed');
    const blockers=[];if(scope!=='full'||!quality.cleanFullGate||!compatibility?.passed||!compatibility.phase11Ready)blockers.push('Full clean-install compatibility evidence required');
    assert.ok(Array.isArray(licenses.blockers)&&Array.isArray(security.findings)&&Array.isArray(security.projects),'Missing release audit evidence');
    if(scope==='full'&&compatibility?.manualAccessibility?.complete!==true)blockers.push('Complete manual accessibility evidence required');
    if(!licenses.releaseReady||licenses.blockers.length)blockers.push('Licensing rights unresolved');
    if(!online||security.onlineRequested!==true||!security.releaseReady||security.findings.length||security.projects.length!==5||!security.projects.every(p=>p.onlineAudit?.status==='clean'))blockers.push('Security review or live registry evidence unresolved');
    blockers.push('Distribution authorization not granted');
    return {blockers,releaseReady:false,publicationAuthorized:false,localArtifactAllowed:scope==='core'||blockers.length===1};
}
async function main(){
    const args=parseReleaseArgs(process.argv.slice(2)),npm=process.env.npm_execpath;assert.ok(npm,'Run through npm run release:pipeline');let o=args,output,lock,attempt;
    const report={schema:1,sourceVersion:read(join(root,'package.json')).version,action:args.action,passed:false,releaseReady:false,publicationAuthorized:false};
    try{
        if(args.action==='resume'){
            output=externalDirectory(repo,args.output,{existing:true});assert.ok(lstatSync(join(output,'run.json')).isFile(),'Invalid run descriptor');const saved=read(join(output,'run.json'));assert.equal(saved.schema,1);assert.equal(saved.origin,realpathSync(repo));assert.equal(saved.sourceVersion,report.sourceVersion);o=saved.options;assert.equal(o.action,'start');assert.equal(o.allowInstallScripts,true);assert.equal(o.output,output);assert.deepEqual(originalFingerprint(repo),saved.source,'Original source changed; start a new isolated release');
        }else if(args.output){output=externalDirectory(repo,args.output);o={...args,output};}
        const pre=preflight(o,npm);const source=originalFingerprint(repo);Object.assign(report,{scope:o.scope,preflight:pre,source:{files:source.files,digest:source.digest},stages:qualityPlan({scope:o.scope,install:true,online:o.online}).map(s=>s.id)});
        if(o.scope==='full'&&output)for(const p of [o.visualBaseline,o.performanceReference,o.manualReview])assert.ok(!inside(output,realpathSync(p))&&!inside(realpathSync(p),output),'Release output overlaps reference');
        if(args.action==='plan'){report.passed=true;report.method='Read-only plan; no installs, build, network request or publication';return;}
        if(args.action==='start'){
            mkdirSync(output);write(join(output,'run.json'),{schema:1,origin:realpathSync(repo),sourceVersion:report.sourceVersion,options:o,source,preflight:pre});
        }else assert.deepEqual(pre,read(join(output,'run.json')).preflight,'Preflight configuration changed');
        const lockPath=join(output,'active.lock');const fd=openSync(lockPath,'wx');lock=lockPath;try{writeFileSync(fd,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));}finally{closeSync(fd);}
        attempt=nextAttempt(output);const workspace=join(output,'workspace'),evidence=join(output,'quality');const env=normalizedEnv(o,workspace);
        if(args.action==='start'){
            if(o.online){const r=run(npm,['ping','--fetch-retries=0','--fetch-timeout=15000'],root,env,30000);recordResult(attempt,'registry-ping',r);requireSuccess(r,'Registry ping');}
            copyWorkspace(repo,workspace,source);
        }else{assert.equal(realpathSync(workspace),workspace,'Invalid workspace path');latestCheckpoint(evidence);}
        const producer=join(workspace,'ensemble-ui');report.workspace=workspace;report.evidence=evidence;
        const qargs=qualityOptions(o,evidence,args.action==='resume');parseQualityArgs(qargs);
        // Inherit console progress; the existing runner writes immutable per-stage logs.
        const q=spawnSync(process.execPath,[join(producer,'scripts/qa/quality/test-quality.mjs'),...qargs],{cwd:producer,env,stdio:'inherit',windowsHide:true,shell:false});
        assert.ok(!q.error&&q.status===0&&!q.signal,'Quality run incomplete; inspect evidence and resume only if its checkpoint remains valid');
        const quality=read(join(evidence,'quality.json'));assert.equal(quality.passed,true);assert.equal(quality.sourceVersion,report.sourceVersion);
        const last=latestCheckpoint(evidence);assert.deepEqual(last.workspace,workspaceFingerprint(workspace),'Workspace changed after quality verification');
        const packed=packFingerprint(producer,npm);assertFingerprint(quality.provenance.package,packed,'Quality package');
        let compatibility=null;
        if(o.scope==='full'){
            const r=run(npm,['run','--silent','test:qa:compatibility','--',evidence],producer,env,15*60*1000);recordResult(attempt,'compatibility',r);compatibility=JSON.parse(requireSuccess(r,'Full compatibility reconciliation'));assert.equal(compatibility.sourceVersion,report.sourceVersion);assert.equal(compatibility.phase11Ready,true);
        }
        const licenses=jsonGate(attempt,'licenses',run(npm,['run','--silent','audit:licenses'],producer,env),report.sourceVersion,'integrityPassed');
        const security=jsonGate(attempt,'security',run(npm,['run','--silent',o.online?'audit:security':'audit:dependencies'],producer,env,5*60*1000),report.sourceVersion,'inventoryPassed');
        const distribution=jsonGate(attempt,'distribution',run(npm,['run','--silent','audit:distribution'],producer,env),report.sourceVersion,'passed');
        const contracts=jsonGate(attempt,'contracts',run(npm,['run','--silent','audit:contracts'],producer,env),report.sourceVersion,'passed');
        for(const g of [licenses,distribution,contracts])assert.equal(g.execution.exitCode,0,'Mandatory audit failed');
        if(!o.online)assert.equal(security.execution.exitCode,0,'Dependency inventory failed');else if(security.execution.exitCode!==0)assert.equal(security.data.releaseReady,false,'Contradictory security evidence');
        const decision=gateDecision(o.scope,o.online,quality,licenses.data,security.data,distribution.data,contracts.data,compatibility);Object.assign(report,decision,{qualityStages:quality.stages.length,packageDigest:packed.digest,licensingBlockers:licenses.data.blockers.length,securityFindings:security.data.findings.length});
        assert.deepEqual(last.workspace,workspaceFingerprint(workspace),'Workspace changed during final audits');assert.deepEqual(originalFingerprint(repo),source,'Original source changed during release');
        if(decision.localArtifactAllowed){
            const dest=join(attempt,'artifact');mkdirSync(dest);const r=run(npm,['pack','--offline','--ignore-scripts','--json','--pack-destination',dest],producer,env);recordResult(attempt,'npm-pack',r);const rows=JSON.parse(requireSuccess(r,'Local pack'));assert.equal(rows.length,1);const row=rows[0];assert.equal(row.name,'@ilecy/ensemble-ui');assert.equal(row.version,report.sourceVersion);assert.equal(basename(row.filename),row.filename);const path=join(dest,row.filename);assert.ok(lstatSync(path).isFile());const bytes=readFileSync(path);const actual=verifyTarball(bytes,packed);assert.equal(actual.bytes,row.size);assertFingerprint(packed,packFingerprint(producer,npm),'Pack inputs');report.artifact={path,...actual,localOnly:true};
        }
        report.passed=o.scope==='core'||decision.blockers.length===1;report.method='Local unsigned engineering evidence; no publication permission or production certification';
        if(!report.passed)process.exitCode=1;
    }catch(error){report.error=error.message;process.exitCode=1;console.error(`FAIL ${error.message}`);}
    finally{try{if(attempt)write(join(attempt,'release.json'),report);}finally{if(lock)unlinkSync(lock);console.log(JSON.stringify(report,null,2));}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
