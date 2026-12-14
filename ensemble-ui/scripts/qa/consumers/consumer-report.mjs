import assert from 'node:assert/strict';
import {consumerScenes,consumerDependencies,profileIds} from './consumer-plan.mjs';
import {inspectStage} from '../../framework/review.mjs';
import {launchMode,playwrightVersion} from '../browser-adapter.mjs';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function inspectConsumerProfile(report,profile,lock,context){
  assert.equal(report?.schema,1);assert.equal(report.sourceVersion,context.version);assert.equal(report.profile,profile);assert.equal(report.passed,true);assert.equal(report.error,undefined);assert.equal(report.cleanupError,undefined);assert.equal(report.freshnessVerified,false);
  const core=inspectStage('consumer',report,context);
  assert.ok(hex(report.packageDigest)&&hex(report.dependencyLockDigest),'Missing package/dependency digest');assert.equal(report.samePackage,true);
  const dependencies=consumerDependencies(lock,profile);assert.deepEqual(report.resolvedDependencies,dependencies);assert.deepEqual(report.checks.find(c=>c.name==='independent installation').dependencies,dependencies);
  assert.ok(Array.isArray(report.resolvedTree)&&new Set(report.resolvedTree.map(r=>r.path)).size===report.resolvedTree.length,'Dependency tree missing or duplicate');
  for(const [name,version] of Object.entries(dependencies))assert.equal(report.resolvedTree.find(r=>r.path===`node_modules/${name}`)?.version,version,`Resolved tree: ${name}`);
  const browser=report.browserMatrix;assert.equal(browser?.engine,'chromium');assert.equal(browser.launchMode,launchMode('chromium'));assert.equal(browser.playwrightVersion,playwrightVersion);assert.ok(typeof browser.browser==='string'&&browser.browser.length);
  assert.deepEqual(browser.rows?.map(r=>r.id),consumerScenes.map(s=>s.id),'Consumer scene inventory');
  for(const [i,scene] of consumerScenes.entries()){
    const row=browser.rows[i];assert.equal(row.passed,true);assert.equal(row.error,undefined);assert.deepEqual(row.checks,scene.checks);assert.deepEqual(row.browserErrors,[]);assert.deepEqual(row.hydrationErrors,[]);assert.ok(Number.isSafeInteger(row.trustedInputs)&&row.trustedInputs>0,'Missing trusted input');
  }
  return {serverCases:core.serverCases,packageChecks:report.checks.length,browserCases:consumerScenes.length,browserChecks:consumerScenes.reduce((n,s)=>n+s.checks.length,0),hydrationCases:consumerScenes.filter(s=>s.hydration).length};
}
export function inspectConsumerMatrix(rows,profiles,lock,context){
  assert.ok(profiles.length&&new Set(profiles).size===profiles.length&&profiles.every(p=>profileIds.includes(p)),'Invalid profile selection');
  assert.deepEqual(rows.map(r=>r.profile),profiles,'Exact profile inventory');
  const summaries=rows.map((row,i)=>inspectConsumerProfile(row,profiles[i],lock,context));
  assert.ok(rows.every(r=>r.packageDigest===rows[0].packageDigest),'Profile packages differ');
  assert.ok(rows.every(r=>r.browserMatrix.browser===rows[0].browserMatrix.browser),'Browser versions differ');
  return {profiles:rows.length,fullMatrix:rows.length===profileIds.length,...Object.fromEntries(Object.keys(summaries[0]).map(key=>[key,summaries.reduce((n,s)=>n+s[key],0)]))};
}
