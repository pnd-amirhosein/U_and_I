// A single fail-fast quality run. No automatic baseline updates, no publishing.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {platform,arch,release} from 'node:os';
import {parseQualityArgs,qualityPlan,qualityArgs,cleanOutputs} from './quality-plan.mjs';
import {inside,digest,sourceFingerprint,packFingerprint,fingerprint,assertClean,assertFingerprint} from './quality-provenance.mjs';
import {validateQualityReport} from './quality-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),repo=resolve(root,'..');
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
const report={schema:1,sourceVersion:pkg.version,passed:false,fullMatrix:false,cleanFullGate:false,freshnessVerified:false,scope:null,cleanInstall:false,online:false,node:process.version,platform:{os:platform(),arch:arch(),release:release()},startedAt:new Date().toISOString(),method:'Observed local clean-output build, strict child diagnostics and SHA-256 source/published-file consistency. Not signed supply-chain attestation or universal compatibility certification.',references:null,provenance:{cleanOutputsObserved:false,sameSource:false,samePackage:false},stages:[]};
let output,source,pack,build,validator,c;
const npm=process.env.npm_execpath;
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const compact=({files,digest})=>({files,digest});
const save=(name,value)=>writeFileSync(join(output,name),JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const log=(s)=>console.error(s);
function assertStable(){assertFingerprint(source,sourceFingerprint(root),'Source');if(pack)assertFingerprint(pack,fingerprint(root,pack.entries.map(([p])=>p)),'Published package');}
async function loadContext(){const {inspectBrowserBuild}=await import('../browser-build.mjs');build=inspectBrowserBuild(root);assert.equal(build.passed,true,build.error);validator=await import('./quality-validate.mjs');c=validator.context(root,build,pack);}

try{
    const o=parseQualityArgs(process.argv.slice(2));assert.ok(npm,'Run through npm run test:qa:quality');
    const npmInfo=spawnSync(process.execPath,[npm,'--version'],{cwd:root,encoding:'utf8',timeout:30000,windowsHide:true});assert.ok(!npmInfo.error&&npmInfo.status===0,'Cannot determine npm version');report.npm=npmInfo.stdout.trim();assert.ok(report.npm,'Missing npm version');
    if(o.review){
        const previous=read(join(o.review,'quality.json'));const summary=validateQualityReport(previous,o.review);assert.equal(previous.sourceVersion,pkg.version);assert.equal(previous.node,process.version,'Node version changed');assert.equal(previous.npm,report.npm,'npm version changed');assert.deepEqual(previous.platform,report.platform,'Host platform changed');
        source=sourceFingerprint(root);pack=packFingerprint(root,npm);assertFingerprint(previous.provenance.source,source,'Source');assertFingerprint(previous.provenance.package,pack,'Package');await loadContext();assert.equal(previous.provenance.browserArtifactDigest,build.artifactDigest);
        assert.deepEqual(read(join(o.review,'source-fingerprint.json')),source);assert.deepEqual(read(join(o.review,'package-fingerprint.json')),pack);
        if(previous.references)validator.validateReferences(previous.references,o.review,pkg.version);
        for(const [i,s] of qualityPlan({scope:previous.scope,install:previous.cleanInstall,online:previous.online}).entries()){
            const result=validator.verifyStage(s,readFileSync(join(o.review,s.id+'.stdout.log'),'utf8'),c,o.review,{...previous.references,online:previous.online});assert.deepEqual(result,previous.stages[i].summary,`${s.id} summary changed`);
        }
        assertStable();assertFingerprint(pack,packFingerprint(root,npm),'Package inventory');console.log(JSON.stringify({schema:1,sourceVersion:pkg.version,passed:true,action:'review',...summary,method:'Read-only evidence revalidation against current files; no build or test execution.'},null,2));
    }else{
        const parent=realpathSync(dirname(o.output));const path=join(parent,basename(o.output));assert.ok(!inside(realpathSync(repo),path),'Quality evidence must be outside the repository');if(o.visualBaseline)assert.ok(!inside(realpathSync(o.visualBaseline),path),'Cannot write into approved visual baseline');mkdirSync(path);output=path;report.evidenceDirectory=output;
        Object.assign(report,{scope:o.scope,cleanInstall:o.install,online:o.online});
        if(o.scope==='full'){
            // Validate/copy existing references before touching dependencies or build outputs.
            const {readApprovedBaseline}=await import('../visual-report.mjs');const v=readApprovedBaseline(o.visualBaseline);
            assert.ok(!inside(realpathSync(o.visualBaseline),output),'Cannot write into approved visual baseline');
            const p=readFileSync(o.performanceReference),m=readFileSync(o.manualReview);
            const {inspectPerformanceReport}=await import('../performance-report.mjs');const {inspectManualReview}=await import('../accessibility/a11y-report.mjs');const {decodeReport}=await import('../browser/browser-matrix-report.mjs');
            inspectPerformanceReport(decodeReport(p));assert.equal(inspectManualReview(decodeReport(m),pkg.version).passed,true,'Manual review must pass before full run');
            writeFileSync(join(output,'performance-reference.json'),p,{flag:'wx'});writeFileSync(join(output,'manual-review.json'),m,{flag:'wx'});
            report.references={visualPath:realpathSync(o.visualBaseline),visual:v.digest,performance:digest(p),manual:digest(m)};
        }
        const plan=qualityPlan(o);
        for(const s of plan){
            if(source)assertStable();
            const args=qualityArgs(s,{visualBaseline:report.references?.visualPath},output);
            const installInputs=s.kind==='install'?fingerprint(join(repo,s.app),['package.json','package-lock.json']):null;
            const row={id:s.id,script:s.script,app:s.app,args,passed:false,exitCode:null,signal:null,summary:null};report.stages.push(row);log(`RUN ${s.id}`);
            const start=performance.now();const r=spawnSync(process.execPath,[npm,...args],{cwd:join(repo,s.app),encoding:'utf8',timeout:90*60*1000,maxBuffer:64*1024*1024,windowsHide:true,env:{...process.env,NO_COLOR:'1'}});
            row.elapsedMs=Math.round(performance.now()-start);row.exitCode=r.status;row.signal=r.signal??null;
            const stdout=r.stdout??'',stderr=r.stderr??'';
            for(const [key,value] of [['stdout',stdout],['stderr',stderr]]){writeFileSync(join(output,`${s.id}.${key}.log`),value,{flag:'wx'});row[key+'Sha256']=digest(value);}
            try{
                assert.ok(!r.error&&r.status===0&&!r.signal,`${s.id}: ${r.error?.message??r.signal??`exit ${r.status}`}\n${stderr.slice(-5000)}\n${stdout.slice(-2000)}`);
                if(installInputs)assertFingerprint(installInputs,fingerprint(join(repo,s.app),['package.json','package-lock.json']),'Install inputs');
                if(s.id==='assets'){source=sourceFingerprint(root);report.provenance.source=compact(source);save('source-fingerprint.json',source);}
                if(s.id==='clean'){assertClean(root);report.provenance.cleanOutputsObserved=true;report.provenance.cleaned=[...cleanOutputs];}
                if(s.id==='angular-build'){pack=packFingerprint(root,npm);report.provenance.package=compact(pack);save('package-fingerprint.json',pack);await loadContext();report.provenance.browserArtifactDigest=build.artifactDigest;}
                if(c)row.summary=validator.verifyStage(s,stdout,c,output,{...report.references,online:o.online});
                if(source)assertStable();row.passed=true;log(`PASS ${s.id}`);
            }catch(e){row.error=e.message;throw e;}
        }
        assertStable();assertFingerprint(pack,packFingerprint(root,npm),'Package inventory');
        if(report.references)validator.validateReferences(report.references,output,pkg.version);
        report.provenance.sameSource=true;report.provenance.samePackage=true;report.freshnessVerified=true;
        report.fullMatrix=o.scope==='full';report.cleanFullGate=report.fullMatrix&&o.install;report.passed=true;
        report.summary=validateQualityReport(report,output);
    }
}catch(e){report.passed=false;report.fullMatrix=false;report.cleanFullGate=false;report.freshnessVerified=false;report.error=e.message;log(`FAIL ${e.message}`);process.exitCode=1;}
if(!process.argv.includes('--review')||!report.passed&&report.error){report.finishedAt=new Date().toISOString();if(output)save('quality.json',report);console.log(JSON.stringify(report,null,2));}
