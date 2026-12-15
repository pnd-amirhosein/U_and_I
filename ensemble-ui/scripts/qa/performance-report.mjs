import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {settings,limits,performanceCases} from './performance-plan.mjs';
import {summarizeSamples} from '../performance/metrics.mjs';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const int=v=>Number.isSafeInteger(v)&&v>=0;
export const heapKeys=['usedHeapBytes','nodes','jsEventListeners','documents'];
function validateSample(s){for(const key of ['mountMs','updateMs'])assert.ok(number(s?.[key]),`Invalid ${key}`);for(const key of ['documentElements','fixtureElements'])assert.ok(int(s?.[key])&&s[key]>0,`Invalid ${key}`);}
export function inspectPerformanceRow(row,c){
  assert.equal(row.id,c.id);assert.equal(row.passed,true);assert.equal(row.error,undefined);assert.deepEqual(row.browserErrors,[]);assert.equal(row.registered,39);assert.ok(number(row.setupMs)&&row.setupMs<=limits.setupMs,'Registration budget');
  assert.equal(row.clean,true,'Fixture cleanup');
  if(c.kind==='render'){
    validateSample(row.cold);assert.ok(row.cold.mountMs<=limits.coldMs&&row.cold.updateMs<=limits.coldMs,'Cold rendering budget');
    assert.equal(row.samples?.length,settings.runs);row.samples.forEach(validateSample);assert.equal(row.warmups,settings.warmups);
    for(const key of ['mountMs','updateMs'])assert.ok(summarizeSamples(row.samples.map(s=>s[key])).p95<=limits.warmP95Ms,`${key} p95 budget`);
    assert.ok(Array.isArray(row.resources)&&row.resources.length>0&&row.resources.every(r=>typeof r.path==='string'&&int(r.decodedBytes)&&int(r.encodedBytes)),'Resource evidence');
  }else{
    assert.equal(row.warmups,settings.warmups);assert.equal(row.cycles?.length,settings.cycles);
    for(const [i,s] of row.cycles.entries()){assert.equal(s.cycle,i+1);assert.equal(s.opened,3);assert.equal(s.explicitCloses,1);assert.equal(s.disconnectsWhileOpen,2);assert.equal(s.connectedPortals,0);assert.equal(s.fixtureElements,0);assert.ok(number(s.elapsedMs));}
    assert.deepEqual(row.snapshots?.map(s=>s.cycle),[0,5,10,15,20]);
    for(const s of row.snapshots)for(const k of heapKeys)assert.ok(int(s[k]),`Invalid ${k}`);
    for(const k of heapKeys){const limit=limits[k==='usedHeapBytes'?'heapBytes':k];assert.ok(Math.max(...row.snapshots.map(s=>s[k]-row.snapshots[0][k]))<=limit,`${k} retention budget`);}
  }
}
export function inspectPerformanceReport(r){
  assert.equal(r.schema,1);assert.equal(r.passed,true);assert.equal(r.freshnessVerified,false);assert.equal(r.error,undefined);assert.equal(r.cleanupError,undefined);
  assert.ok(hex(r.artifactDigest)&&hex(r.fixtureDigest));assert.equal(r.sameArtifacts,true);assert.equal(r.sameFixtures,true);assert.deepEqual(r.settings,settings);assert.deepEqual(r.limits,limits);
  assert.ok(r.environment?.engine==='chromium'&&r.environment.launchMode==='full-browser-headless'&&r.environment.playwrightVersion==='1.58.2'&&r.environment.browser&&r.environment.cpu&&r.environment.node&&r.environment.platform&&r.environment.arch&&r.environment.release,'Missing environment');
  assert.deepEqual(r.rows?.map(x=>x.id),performanceCases.map(c=>c.id));r.rows.forEach((row,i)=>inspectPerformanceRow(row,performanceCases[i]));
  return {cases:performanceCases.length,renderCases:16,lifetimeCases:12,warmSamples:16*settings.runs,lifetimeCycles:12*settings.cycles,heapSnapshots:12*(settings.cycles/settings.snapshotEvery+1)};
}
export function comparePerformanceReports(reference,current){
  inspectPerformanceReport(reference);inspectPerformanceReport(current);assert.deepEqual(current.environment,reference.environment,'Environment differs');assert.equal(current.fixtureDigest,reference.fixtureDigest,'Fixture digest differs');
  const regressions=[];for(const [i,c] of performanceCases.entries())if(c.kind==='render')for(const key of ['mountMs','updateMs']){
    const before=summarizeSamples(reference.rows[i].samples.map(s=>s[key])).p95,after=summarizeSamples(current.rows[i].samples.map(s=>s[key])).p95;
    if(after>before*1.5+50)regressions.push({id:c.id,metric:key,before,after,limit:before*1.5+50});
  }
  return {passed:regressions.length===0,sameArtifacts:reference.artifactDigest===current.artifactDigest,referenceVersion:reference.sourceVersion,currentVersion:current.sourceVersion,regressions,method:'Same environment and fixture digest; warm p95 may grow at most 50% plus 50 ms. No automatic baseline updates.'};
}

// Match the exact current fixture identity before an expensive full release.
const files=['scripts/test-performance-matrix.mjs','scripts/qa/performance-plan.mjs','scripts/qa/performance-report.mjs','scripts/qa/performance-server.mjs','scripts/performance/browser-fixture.mjs','scripts/performance/resource-fixture.mjs','scripts/performance/fixtures.mjs','scripts/performance/metrics.mjs','scripts/framework/native-fixture.mjs','scripts/qa/browser-adapter.mjs','scripts/qa/deadline.mjs'];
export function performanceFixtureDigest(root) {const hash=b=>createHash('sha256').update(b).digest('hex');return hash(JSON.stringify(files.map(p=>[p,hash(readFileSync(join(root,p)))])));}
