import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {parseQualityArgs,qualityPlan,qualityArgs,cleanOutputs} from '../../qa/quality/quality-plan.mjs';
import {digest,fingerprint,assertFingerprint,sourceFingerprint,assertClean,inside} from '../../qa/quality/quality-provenance.mjs';
import {strictNode,successfulJson,validateQualityReport} from '../../qa/quality/quality-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
function scratch(fn){const d=mkdtempSync(join(tmpdir(),'eui-quality-test-'));try{return fn(d);}finally{rmSync(d,{recursive:true,force:true});}}
const core={scope:'core',install:false,online:false},full={...core,scope:'full',install:true,online:true};
test('quality arguments require new output, explicit full references, and reject skip and duplicate flags',()=>{
    assert.deepEqual(parseQualityArgs(['--output','out']),{...core,output:resolve('out')});
    const o=parseQualityArgs(['--scope','full','--install','--online','--output','out','--visual-baseline','v','--performance-reference','p','--manual-review','m']);assert.equal(o.scope,'full');assert.equal(o.install,true);assert.equal(o.visualBaseline,resolve('v'));
    for(const a of [[],['--scope','full','--output','out'],['--output','out','--skip'],['--output','out','--output','other'],['--output','out','--manual-review','m'],['--review','r','--install'],['--output','--scope']])assert.throws(()=>parseQualityArgs(a));
    assert.equal(parseQualityArgs(['--review','r']).review,resolve('r'));
});
test('core and full plans retain mandatory ordered gates and do not conflate scope',()=>{
    const c=qualityPlan(core),f=qualityPlan(full);assert.equal(c.length,18);assert.equal(f.length,37);assert.equal(f[0].id,'install-ensemble-ui');assert.equal(f.filter(x=>x.kind==='install').length,4);
    assert.deepEqual(c.map(s=>s.id),f.slice(4,4+c.length).map(s=>s.id));assert.ok(c.findIndex(s=>s.id==='clean')<c.findIndex(s=>s.id==='core-build'));assert.ok(c.findIndex(s=>s.id==='angular-build')<c.findIndex(s=>s.id==='node'));
    for(const id of ['behavior','framework-matrix','manual-a11y','visual','browser-performance','performance-compare'])assert.ok(f.some(s=>s.id===id));assert.ok(!c.some(s=>s.kind==='matrix'));assert.ok(f.find(s=>s.id==='framework-matrix').args.includes('--online'));
});
test('install is strict and offline by default; no force or silent peer bypass',()=>{const p=qualityPlan({...core,install:true})[0];assert.deepEqual(p.args,['ci','--loglevel=error','--no-audit','--no-fund','--strict-peer-deps','--legacy-peer-deps=false','--force=false','--offline']);});
test('fingerprints are sorted and detect changed bytes, missing files and duplicates',()=>scratch(d=>{
    writeFileSync(join(d,'a'),'x');writeFileSync(join(d,'b'),'y');const fp=fingerprint(d,['b','a']);assert.deepEqual(fp,fingerprint(d,['a','b']));assert.deepEqual(fp.entries.map(x=>x[0]),['a','b']);writeFileSync(join(d,'a'),'z');assert.throws(()=>assertFingerprint(fp,fingerprint(d,['a','b']),'Source'),/bytes changed/);assert.throws(()=>fingerprint(d,['a','a']));assert.throws(()=>fingerprint(d,['../escape']));assert.throws(()=>fingerprint(d,['missing']));
}));
test('source fingerprint separates generated wrappers and outputs from canonical build inputs',()=>scratch(d=>{
    const r=join(d,'ensemble-ui');for(const p of ['src','packages','angular-build','scripts','docs'])mkdirSync(join(r,p),{recursive:true});for(const app of ['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue'])mkdirSync(join(d,app));
    writeFileSync(join(r,'package.json'),'{}');writeFileSync(join(r,'src','index.ts'),'a');const fp=sourceFingerprint(r);mkdirSync(join(r,'packages','react'));writeFileSync(join(r,'packages','react','generated.ts'),'new');writeFileSync(join(r,'src','components.d.ts'),'generated');assert.deepEqual(sourceFingerprint(r),fp);writeFileSync(join(r,'src','index.ts'),'b');assert.throws(()=>assertFingerprint(fp,sourceFingerprint(r),'Source'));
}));
test('clean verification rejects any surviving output and path containment is segment-aware',()=>scratch(d=>{
    assertClean(d);for(const path of cleanOutputs){const p=join(d,path);mkdirSync(p,{recursive:true});assert.throws(()=>assertClean(d),/Output survived clean/);rmSync(p,{recursive:true});}assert.equal(inside(d,join(d,'child')),true);assert.equal(inside(d,d+'-other'),false);
}));
const counts={tests:1,passed:1,failed:0,skipped:0,cancelled:0,todo:0};
const expected={tooling:['scripts/tests/tooling/a.test.mjs'],unit:['scripts/tests/unit/b.test.ts']};
const nodeFixture=()=>({sourceVersion:'0.0.107',passed:true,suites:Object.entries(expected).map(([name,[file]])=>({name,passed:true,errors:[],counts:{...counts},files:[{file,success:true,counts:{...counts}}]}))});
test('strict node gate rejects missing suites, files, skips, empty runs and inconsistent per-file totals',()=>{
    assert.deepEqual(strictNode(nodeFixture(),'0.0.107',expected),{tests:2});for(const mutate of [r=>r.suites.pop(),r=>r.suites[0].files.pop(),r=>r.suites[0].counts.skipped=1,r=>r.suites[0].counts.tests=0,r=>r.suites[0].files[0].counts.passed=0,r=>r.suites[1].errors.push('missing')]){const r=nodeFixture();mutate(r);assert.throws(()=>strictNode(r,'0.0.107',expected));}
});
test('JSON gate rejects old version, failure and cleanup failure even when passed flag is true',()=>{const r={passed:true,sourceVersion:'0.0.107'};successfulJson(r,'0.0.107');for(const delta of [{sourceVersion:'0.0.106'},{passed:false},{cleanupError:'EPERM'},{error:'failure'}])assert.throws(()=>successfulJson({...r,...delta},'0.0.107'));});
function evidence(d,o=core){const sha=digest('test');const r={schema:1,sourceVersion:'0.0.107',npm:'10.9.8',evidenceDirectory:d,scope:o.scope,online:o.online,cleanInstall:o.install,passed:true,fullMatrix:o.scope==='full',cleanFullGate:o.scope==='full'&&o.install,freshnessVerified:true,provenance:{cleanOutputsObserved:true,cleaned:[...cleanOutputs],sameSource:true,samePackage:true,source:{digest:sha,files:1},package:{digest:sha,files:1},browserArtifactDigest:sha},references:o.scope==='full'?{visualPath:join(d,'baseline'),visual:sha,performance:sha,manual:sha}:null,stages:qualityPlan(o).map(s=>({id:s.id,app:s.app,script:s.script,args:qualityArgs(s,{visualBaseline:join(d,'baseline')},d),passed:true,exitCode:0,signal:null,elapsedMs:1,stdoutSha256:sha,stderrSha256:sha}))};for(const s of r.stages)for(const kind of ['stdout','stderr'])writeFileSync(join(d,`${s.id}.${kind}.log`),'test');return r;}
test('complete evidence validates only its stated scope; core cannot claim full acceptance',()=>scratch(d=>{const r=evidence(d);assert.deepEqual(validateQualityReport(r,d),{stages:18,scope:'core',cleanFullGate:false});r.fullMatrix=true;assert.throws(()=>validateQualityReport(r,d));}));
test('full evidence rejects missing, reordered or unsuccessful stages and absent reference identities',()=>scratch(d=>{const r=evidence(d,full);assert.equal(validateQualityReport(r,d).cleanFullGate,true);for(const change of [r=>r.stages.pop(),r=>r.stages.reverse(),r=>r.stages[3].exitCode=1,r=>r.stages[3].passed=false,r=>r.references=null,r=>r.provenance.sameSource=false,r=>r.provenance.samePackage=false]){const x=structuredClone(r);change(x);assert.throws(()=>validateQualityReport(x,d));}}));
test('review detects edited or missing stage logs rather than trusting summary flags',()=>scratch(d=>{const r=evidence(d);writeFileSync(join(d,'node.stdout.log'),'altered');assert.throws(()=>validateQualityReport(r,d),/changed/);rmSync(join(d,'node.stdout.log'));assert.throws(()=>validateQualityReport(r,d));}));
test('actual plan references existing scripts and retains clock correction',()=>{const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));for(const s of qualityPlan(full))if(s.script)assert.ok(pkg.scripts[s.script],s.script);assert.match(readFileSync(join(root,'scripts/test-performance-matrix.mjs'),'utf8'),/addInitScript\(freezeBenchmarkDate/);});
