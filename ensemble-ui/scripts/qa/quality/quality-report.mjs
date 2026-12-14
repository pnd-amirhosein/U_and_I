import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {qualityPlan,qualityArgs,cleanOutputs} from './quality-plan.mjs';
import {digest} from './quality-provenance.mjs';
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function strictNode(report,version,expected){
    assert.equal(report.sourceVersion,version);assert.equal(report.passed,true);assert.deepEqual(report.suites?.map(s=>s.name),['tooling','unit']);
    let total=0;for(const s of report.suites){assert.equal(s.passed,true);assert.deepEqual(s.errors,[]);const c=s.counts;assert.ok(Number.isSafeInteger(c.tests)&&c.tests>0);assert.equal(c.passed,c.tests);for(const k of ['failed','skipped','cancelled','todo'])assert.equal(c[k],0,`${s.name}: ${k}`);
        assert.deepEqual(s.files.map(f=>f.file).sort(),[...expected[s.name]].sort());for(const k of ['tests','passed','failed','skipped','cancelled','todo']){assert.ok(s.files.every(f=>f.success===true&&Number.isSafeInteger(f.counts?.[k])&&f.counts[k]>=0&&f.counts.tests>0));assert.equal(s.files.reduce((n,f)=>n+f.counts[k],0),c[k],`Per-file ${k}`);}total+=c.tests;
    }return {tests:total};
}
export function successfulJson(r,version){assert.equal(r?.passed,true,'Diagnostic failed');assert.equal(r.sourceVersion,version,'Diagnostic version mismatch');assert.ok(!r.error&&!r.cleanupError,'Diagnostic execution/cleanup error');}
export function validateQualityReport(r,dir){
    assert.equal(r.schema,1);assert.equal(r.passed,true,'Incomplete quality run');assert.equal(r.error,undefined);assert.ok(['core','full'].includes(r.scope));assert.equal(typeof r.cleanInstall,'boolean');assert.equal(typeof r.online,'boolean');
    assert.equal(r.fullMatrix,r.scope==='full');assert.equal(r.cleanFullGate,r.fullMatrix&&r.cleanInstall);assert.equal(r.freshnessVerified,true);assert.equal(r.provenance.cleanOutputsObserved,true);assert.deepEqual(r.provenance.cleaned,cleanOutputs);assert.equal(r.provenance.sameSource,true);assert.equal(r.provenance.samePackage,true);
    for(const k of ['source','package']){const f=r.provenance[k];assert.ok(hex(f.digest)&&Number.isSafeInteger(f.files)&&f.files>0);}
    assert.ok(hex(r.provenance.browserArtifactDigest));assert.ok(typeof r.evidenceDirectory==='string'&&r.evidenceDirectory.length);assert.ok(typeof r.npm==='string'&&r.npm.length);
    const expected=qualityPlan({scope:r.scope,install:r.cleanInstall,online:r.online});assert.deepEqual(r.stages?.map(s=>s.id),expected.map(s=>s.id),'Incomplete or reordered stages');
    for(const [i,s] of r.stages.entries()){
        const e=expected[i];assert.equal(s.passed,true);assert.equal(s.exitCode,0);assert.equal(s.signal,null);assert.equal(s.error,undefined);assert.equal(s.script,e.script);assert.equal(s.app,e.app);assert.deepEqual(s.args,qualityArgs(e,{visualBaseline:r.references?.visualPath},r.evidenceDirectory),`${s.id} command arguments differ`);assert.ok(Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0);
        for(const [kind,ext] of [['stdout','stdout.log'],['stderr','stderr.log']]){assert.ok(hex(s[kind+'Sha256']));assert.equal(digest(readFileSync(join(dir,`${s.id}.${ext}`))),s[kind+'Sha256'],`${s.id} ${kind} changed`);}
    }
    assert.ok(r.scope==='core'?r.references===null:r.references&&typeof r.references.visualPath==='string'&&['visual','performance','manual'].every(k=>hex(r.references[k])),'Missing reference identities');
    return {stages:expected.length,scope:r.scope,cleanFullGate:r.cleanFullGate};
}
