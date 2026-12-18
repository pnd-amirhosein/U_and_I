import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {qualityPlan,qualityArgs,cleanOutputs} from '../../qa/quality/quality-plan.mjs';
import {digest} from '../../qa/quality/quality-provenance.mjs';
import {manualTemplate,inspectManualReview} from '../../qa/accessibility/a11y-report.mjs';
import {requireFullReview,buildCompatibilityReport} from '../../qa/quality/compatibility-report.mjs';
const version='0.0.108',pkg={version,peerDependencies:{vue:'^3.4.38',react:'^18 || ^19'}},sha=digest('synthetic'),platform={os:'win32',arch:'x64',release:'test'},chromium='145.0.7632.6';
function fixture(fn,{install=true,manualGap=false}={}){
    const dir=mkdtempSync(join(tmpdir(),'eui-compatibility-test-'));
    try{
        const options={scope:'full',install,online:true},base={sourceVersion:version,passed:true,artifactDigest:sha};
        const manual=manualTemplate(version);manual.reviewer='test';manual.environment='test';for(const i of manual.items){i.status=manualGap&&i.id==='screen-reader'?'not-run':'pass';i.evidence='synthetic';}
        const manualBytes=JSON.stringify(manual);writeFileSync(join(dir,'manual-review.json'),manualBytes);
        const q={schema:1,sourceVersion:version,node:'v22.16.0',npm:'10.9.2',platform,scope:'full',online:true,cleanInstall:install,passed:true,fullMatrix:true,cleanFullGate:install,freshnessVerified:true,evidenceDirectory:dir,provenance:{cleanOutputsObserved:true,cleaned:[...cleanOutputs],sameSource:true,samePackage:true,source:{digest:sha,files:1},package:{digest:sha,files:1},browserArtifactDigest:sha},references:{visualPath:join(dir,'baseline'),visual:sha,performance:sha,manual:digest(manualBytes)},stages:[]};
        const reports={behavior:{...base,fullMatrix:true,playwrightVersion:'1.58.2',platform,results:['chromium','firefox','webkit'].map(engine=>({engine,browser:`${engine}/${engine==='chromium'?chromium:'1.0'}`,launchMode:engine==='chromium'?'full-browser-headless':'headless',gates:['native','compiled','e2e'].map(kind=>({kind}))}))},'framework-matrix':{...base,fullMatrix:true,build:{artifactDigest:sha},profiles:['locked','compatibility'].map(profile=>({profile,packageDigest:sha,dependencyLockDigest:sha,resolvedDependencies:{vue:profile==='locked'?'3.5.42':'3.4.38'},browserMatrix:{browser:chromium,rows:[{id:'vue-vee-hydration',passed:true,checks:['initial-model']}]}}))},a11y:{...base,browser:chromium,platform},visual:{...base,baselineSourceVersion:'0.0.103',baselineDigest:sha,environment:{browser:chromium,platform}},'browser-performance':{...base,environment:{browser:chromium,platform:platform.os,arch:platform.arch,release:platform.release,node:q.node}},'performance-compare':{passed:true,referenceVersion:'0.0.106',regressions:[]}};
        for(const s of qualityPlan(options)){
            const stdout=JSON.stringify(reports[s.id]??{});writeFileSync(join(dir,s.id+'.stdout.log'),stdout);writeFileSync(join(dir,s.id+'.stderr.log'),'');
            q.stages.push({id:s.id,app:s.app,script:s.script,args:qualityArgs(s,{visualBaseline:q.references.visualPath},dir),passed:true,exitCode:0,signal:null,elapsedMs:1,stdoutSha256:digest(stdout),stderrSha256:digest(''),summary:s.id==='manual-a11y'?inspectManualReview(manual,version):{synthetic:true}});
        }
        const review={sourceVersion:version,passed:true,action:'review',scope:'full',stages:q.stages.length,cleanFullGate:install};
        const change=(id,fn)=>{fn(reports[id]);const b=JSON.stringify(reports[id]);writeFileSync(join(dir,id+'.stdout.log'),b);q.stages.find(s=>s.id===id).stdoutSha256=digest(b);};
        return fn({q,review,dir,change});
    }finally{rmSync(dir,{recursive:true,force:true});}
}
test('requires full current successfully revalidated evidence, rejects core and stale or failed review',()=>fixture(({q,review})=>{
    requireFullReview(q,review,version);
    for(const delta of [{scope:'core'},{sourceVersion:'0.0.107'},{passed:false},{fullMatrix:false},{freshnessVerified:false}])assert.throws(()=>requireFullReview({...q,...delta},review,version));
    for(const delta of [{passed:false},{action:'run'},{stages:18},{cleanFullGate:false},{scope:'core'}])assert.throws(()=>requireFullReview(q,{...review,...delta},version));
}));
test('summarizes exact tested versions separately from declared peers and never certifies production',()=>fixture(({q,review,dir})=>{
    const r=buildCompatibilityReport(q,review,dir,pkg);assert.equal(r.phase11Ready,true);assert.equal(r.productionReady,false);assert.equal(r.browsers.length,3);assert.equal(r.profiles[1].versions.vue,'3.4.38');assert.equal(r.declaredPeers.vue,'^3.4.38');assert.equal(r.references.performance.version,'0.0.106');assert.deepEqual(r.outstanding,[]);
}));
test('full without clean install is validated but cannot close strict phase 11',()=>fixture(({q,review,dir})=>{const r=buildCompatibilityReport(q,review,dir,pkg);assert.equal(r.passed,true);assert.equal(r.phase11Ready,false);assert.equal(r.outstanding.length,1);},{install:false}));
test('optional manual gaps remain explicit, never counted as passes',()=>fixture(({q,review,dir})=>{const r=buildCompatibilityReport(q,review,dir,pkg);assert.equal(r.manualAccessibility.complete,false);assert.equal(r.manualAccessibility.summary.pass,4);assert.equal(r.manualAccessibility.gaps[0].id,'screen-reader');},{manualGap:true}));
test('rejects changed log even after successful review',()=>fixture(({q,review,dir})=>{writeFileSync(join(dir,'visual.stdout.log'),'tampered');assert.throws(()=>buildCompatibilityReport(q,review,dir,pkg),/changed/);}));
test('rejects cross-stage browser mismatch even with internally updated log hash',()=>fixture(({q,review,dir,change})=>{change('framework-matrix',r=>r.profiles[1].browserMatrix.browser='other');assert.throws(()=>buildCompatibilityReport(q,review,dir,pkg),/Chromium version differs/);}));
test('rejects core and package digest differences across stages',()=>fixture(({q,review,dir,change})=>{change('a11y',r=>r.artifactDigest=digest('different'));assert.throws(()=>buildCompatibilityReport(q,review,dir,pkg),/Different compiled core/);change('a11y',r=>r.artifactDigest=sha);change('framework-matrix',r=>r.profiles[1].packageDigest=digest('different'));assert.throws(()=>buildCompatibilityReport(q,review,dir,pkg),/Different published package/);}));
test('rejects modified manual evidence',()=>fixture(({q,review,dir})=>{const m=manualTemplate(version);m.reviewer='another';m.environment='test';m.items.forEach(i=>{i.status='pass';i.evidence='other';});writeFileSync(join(dir,'manual-review.json'),JSON.stringify(m));assert.throws(()=>buildCompatibilityReport(q,review,dir,pkg),/Manual evidence changed/);}));
