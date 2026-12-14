
 // EUI 0.0.108: one incident-specific continuation, not a bypass of clean install.
// Run outside the fingerprinted scripts/docs trees. Original quality.json stays untouched.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,realpathSync,renameSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {platform,arch,release} from 'node:os';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const log=s=>console.error(s);
export function inspectFour(stdout){
    const clean=stdout.replace(/\x1b\[[0-9;]*m/g,'');
    const totals=clean.split(/\r?\n/).filter(s=>/^\s*TOTAL:/.test(s));
    assert.equal(totals.length,1,'Expected one final Karma total');
    assert.match(totals[0],/^\s*TOTAL:\s*4 SUCCESS\s*$/,'Expected four successful wrapper cases');
    assert.match(clean,/Executed 4 of 4 SUCCESS\b/,'Missing complete Karma execution');
    assert.match(clean,/Angular wrapper contracts passed against local EUI 0\.0\.108 snapshot\./,'Missing successful wrapper completion');
    return {cases:4};
}
export function stageLogs(dir,row){
    const result={};
    for(const kind of ['stdout','stderr']){
        const b=readFileSync(join(dir,`${row.id}.${kind}.log`));
        assert.equal(hash(b),row[kind+'Sha256'],`${row.id} ${kind} hash mismatch`);
        result[kind]=b.toString('utf8');
    }
    return result;
}
async function main(){
    const [arg,npmArg]=process.argv.slice(2);
    assert.ok(arg,'Usage: node recover-eui-108.mjs <failed evidence directory> [npm-cli.js]');
    const root=realpathSync(process.cwd()),repo=resolve(root,'..'),dir=realpathSync(arg);
    const pkg=read(join(root,'package.json'));assert.equal(pkg.name,'ensemble-ui');assert.equal(pkg.version,'0.0.108');
    const npm=npmArg||process.env.npm_execpath||join(dirname(process.execPath),'node_modules','npm','bin','npm-cli.js');
    assert.ok(existsSync(npm),`npm-cli.js not found: ${npm}. Pass its path as the second argument.`);
    const originalPath=join(dir,'quality.json'),originalBytes=readFileSync(originalPath),original=JSON.parse(originalBytes);
    const originalHash=hash(originalBytes),progressPath=join(dir,'quality-recovery-progress.json'),finalPath=join(dir,'quality-recovered.json'),compatPath=join(dir,'compatibility-recovered.json');
    assert.ok(!existsSync(finalPath)&&!existsSync(compatPath),'Recovered reports already exist; do not overwrite.');
    const load=p=>import(pathToFileURL(join(root,'scripts',p)).href);
    const {qualityPlan,qualityArgs,cleanOutputs}=await load('qa/quality-plan.mjs');
    const {sourceFingerprint,packFingerprint,fingerprint,assertFingerprint,inside}=await load('qa/quality-provenance.mjs');
    const {inspectBrowserBuild}=await load('qa/browser-build.mjs');
    const validator=await load('qa/quality-validate.mjs');
    const {validateQualityReport}=await load('qa/quality-report.mjs');
    const {buildCompatibilityReport}=await load('qa/compatibility-report.mjs');
    assert.ok(!inside(repo,dir),'Evidence directory must be outside repository');
    assert.equal(realpathSync(original.evidenceDirectory),dir);
    assert.equal(original.schema,1);assert.equal(original.sourceVersion,pkg.version);assert.equal(original.scope,'full');
    assert.equal(original.passed,false);assert.equal(original.cleanInstall,false);assert.equal(typeof original.online,'boolean');
    assert.equal(original.node,process.version,'Node version changed');assert.deepEqual(original.platform,{os:platform(),arch:arch(),release:release()});
    const nv=spawnSync(process.execPath,[npm,'--version'],{encoding:'utf8',cwd:root,timeout:30000,windowsHide:true});
    assert.ok(!nv.error&&nv.status===0);assert.equal(nv.stdout.trim(),original.npm,'npm version changed');
    const plan=qualityPlan({scope:'full',install:false,online:original.online});
    const ix=plan.findIndex(s=>s.id==='angular-wrappers');
    assert.deepEqual(original.stages.map(r=>r.id),plan.slice(0,ix+1).map(s=>s.id),'Unexpected failed stage prefix');
    assert.equal(original.stages[ix].passed,false);assert.equal(original.stages[ix].exitCode,0);assert.match(original.stages[ix].error,/Expected complete Karma success summary/);
    assert.equal(original.provenance.cleanOutputsObserved,true);assert.deepEqual(original.provenance.cleaned,cleanOutputs);
    const source=sourceFingerprint(root),pack=packFingerprint(root,npm),build=inspectBrowserBuild(root);
    assert.deepEqual(source,read(join(dir,'source-fingerprint.json')),'Canonical source changed since original run');
    assert.deepEqual(pack,read(join(dir,'package-fingerprint.json')),'Published package changed since original run');
    assertFingerprint(original.provenance.source,source,'Original source');assertFingerprint(original.provenance.package,pack,'Original package');
    assert.equal(build.passed,true,build.error);assert.equal(build.artifactDigest,original.provenance.browserArtifactDigest,'Compiled core changed');
    const c=validator.context(root,build,pack),refs={...original.references,online:original.online};
    const stable=()=>{assert.equal(hash(readFileSync(originalPath)),originalHash,'Original report changed');assertFingerprint(source,sourceFingerprint(root),'Source');assertFingerprint(pack,fingerprint(root,pack.entries.map(([p])=>p)),'Package');};
    const verifyRefs=()=>validator.validateReferences(original.references,dir,pkg.version);
    const verifyRow=(row,i,corrected=false)=>{
        const s=plan[i];assert.equal(row.id,s.id);assert.equal(row.script,s.script);assert.equal(row.app,s.app);
        assert.deepEqual(row.args,qualityArgs(s,{visualBaseline:refs.visualPath},original.evidenceDirectory),'Stage arguments changed');
        assert.equal(row.exitCode,0);assert.equal(row.signal,null);assert.ok(Number.isFinite(row.elapsedMs)&&row.elapsedMs>=0);
        const {stdout}=stageLogs(dir,row);
        const summary=i===ix?inspectFour(stdout):validator.verifyStage(s,stdout,c,dir,refs);
        if(!corrected){assert.equal(row.passed,true);assert.equal(row.error,undefined);assert.deepEqual(row.summary,summary,`${s.id} summary changed`);}
        return summary;
    };
    verifyRefs();stable();
    for(let i=0;i<ix;i++)verifyRow(original.stages[i],i);
    const corrected=structuredClone(original.stages[ix]);corrected.summary=verifyRow(corrected,ix,true);corrected.passed=true;delete corrected.error;
    const prefix=[...original.stages.slice(0,ix),corrected];
    let q={...structuredClone(original),stages:prefix,recovery:{originalReportSha256:originalHash,originalFailure:original.stages[ix].error,method:'Incident-specific continuation: verified original source/package/references and stage logs, corrected exact wrapper total from 3 to 4, executed remaining stages without rebuild or dependency clean installation.'}};
    delete q.error;delete q.finishedAt;delete q.summary;
    const checkpoint=()=>{const tmp=progressPath+'.tmp';writeFileSync(tmp,JSON.stringify(q,null,2)+'\n',{flag:'wx'});renameSync(tmp,progressPath);};
    if(existsSync(progressPath)){
        const prior=read(progressPath);assert.equal(prior.recovery.originalReportSha256,originalHash);assert.equal(prior.passed,false);assert.deepEqual(prior.stages.slice(0,prefix.length),prefix);
        assert.ok(prior.stages.length<=plan.length);q.stages=prior.stages;
        for(let i=prefix.length;i<q.stages.length;i++){
            const row=q.stages[i];if(row.passed)verifyRow(row,i);
            else {assert.equal(i,q.stages.length-1,'Unexpected failed stage');assert.equal(row.id,plan[i].id);stageLogs(dir,row);
                // Preserve both failed logs and the checkpoint before retrying only this stage.
                const suffix='.failed-'+Date.now();
                writeFileSync(progressPath+suffix,readFileSync(progressPath),{flag:'wx'});
                for(const k of ['stdout','stderr'])renameSync(join(dir,`${row.id}.${k}.log`),join(dir,`${row.id}.${k}.log${suffix}`));
                if(row.id==='visual'&&existsSync(join(dir,'visual')))renameSync(join(dir,'visual'),join(dir,'visual'+suffix));
                q.stages.pop();break;
            }
        }
    }
    checkpoint();log(`REUSED ${q.stages.length}/${plan.length} stages (Angular wrappers: 4/4)`);
    try{
        for(let i=q.stages.length;i<plan.length;i++){
            const s=plan[i];stable();const args=qualityArgs(s,{visualBaseline:refs.visualPath},original.evidenceDirectory);
            for(const k of ['stdout','stderr'])assert.ok(!existsSync(join(dir,`${s.id}.${k}.log`)),`Existing ${s.id} log; inspect before retrying`);
            log(`RUN ${s.id}`);const start=performance.now();
            const r=spawnSync(process.execPath,[npm,...args],{cwd:join(repo,s.app),encoding:'utf8',timeout:90*60*1000,maxBuffer:64*1024*1024,windowsHide:true,env:{...process.env,NO_COLOR:'1'}});
            const row={id:s.id,script:s.script,app:s.app,args,passed:false,exitCode:r.status,signal:r.signal??null,summary:null,elapsedMs:Math.round(performance.now()-start)};q.stages.push(row);
            for(const k of ['stdout','stderr']){const v=r[k]??'';writeFileSync(join(dir,`${s.id}.${k}.log`),v,{flag:'wx'});row[k+'Sha256']=hash(v);}
            try{assert.ok(!r.error&&r.status===0&&!r.signal,`${s.id}: ${r.error?.message??r.signal??`exit ${r.status}`}\n${(r.stderr??'').slice(-5000)}\n${(r.stdout??'').slice(-2000)}`);row.summary=validator.verifyStage(s,r.stdout??'',c,dir,refs);stable();row.passed=true;log(`PASS ${s.id}`);}catch(e){row.error=e.message;throw e;}finally{checkpoint();}
        }
        stable();assertFingerprint(pack,packFingerprint(root,npm),'Package inventory');verifyRefs();
        for(let i=0;i<q.stages.length;i++)verifyRow(q.stages[i],i);
        Object.assign(q,{passed:true,fullMatrix:true,cleanFullGate:false,freshnessVerified:true,finishedAt:new Date().toISOString()});
        q.provenance.sameSource=true;q.provenance.samePackage=true;
        q.summary=validateQualityReport(q,dir);
        const review={schema:1,sourceVersion:pkg.version,passed:true,action:'review',...q.summary};
        const compatibility=buildCompatibilityReport(q,review,dir,pkg);
        compatibility.recovery=q.recovery;compatibility.method+=' Incident-specific recovered evidence; original stock quality report is preserved as failed.';
        stable();verifyRefs();
        writeFileSync(finalPath,JSON.stringify(q,null,2)+'\n',{flag:'wx'});
        writeFileSync(compatPath,JSON.stringify(compatibility,null,2)+'\n',{flag:'wx'});
        console.log(JSON.stringify({passed:true,fullMatrix:true,cleanFullGate:false,phase11Ready:false,stages:q.stages.length,quality:finalPath,compatibility:compatPath},null,2));
    }catch(e){q.passed=false;q.fullMatrix=false;q.cleanFullGate=false;q.freshnessVerified=false;q.provenance.sameSource=false;q.provenance.samePackage=false;q.error=e.message;checkpoint();throw e;}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){main().catch(e=>{log(`FAIL ${e.message}`);process.exitCode=1;});}
