import assert from 'node:assert/strict';
import {engines,playwrightVersion,launchMode} from '../browser-adapter.mjs';
import {inspectStage} from '../../framework/review.mjs';
export const gateScripts=Object.freeze({native:'qa/integration/test-native-contracts-browser.mjs',compiled:'qa/integration/test-compiled-components-browser.mjs',e2e:'qa/e2e/test-e2e-browser.mjs'});
const same=(a,b,label)=>{assert.ok(Array.isArray(a),label);assert.deepEqual([...a].sort(),[...b].sort(),label);};
export function inspectEngine(result,context){
  assert.ok(engines.includes(result?.engine),'Unknown engine');assert.equal(result.passed,true,`${result.engine} failed`);assert.equal(result.launchMode,launchMode(result.engine),'Launch mode mismatch');
  assert.ok(typeof result.browser==='string'&&result.browser.startsWith(`${result.engine}/`)&&result.browser.length>result.engine.length+1,'Browser identity mismatch');
  same(result.gates?.map(g=>g.kind),Object.keys(gateScripts),'Gate inventory');
  const summaries={};
  for(const gate of result.gates){
    assert.equal(gate.exitCode,0,`${gate.kind}: child exit`);assert.equal(gate.error,undefined,`${gate.kind}: execution error`);
    assert.equal(gate.report?.browser,result.browser,`${gate.kind}: browser mismatch`);
    summaries[gate.kind]=inspectStage(gate.kind,gate.report,context);
  }
  return summaries;
}
export function inspectMatrix(report,context,build,expectedEngines,platform){
  assert.equal(report?.schema,1,'Matrix schema');assert.equal(report.sourceVersion,context.version,'Matrix version');
  assert.equal(report.playwrightVersion,playwrightVersion,'Playwright version');assert.equal(report.passed,true,'Matrix failed');
  assert.equal(report.artifactDigest,build.artifactDigest,'Build digest mismatch');assert.equal(report.helperDigest,build.source.sha256,'Helper digest mismatch');
  assert.deepEqual(report.platform,platform,'Host platform mismatch');same(report.requestedEngines,expectedEngines,'Requested engines');
  assert.equal(report.fullMatrix,expectedEngines.length===engines.length,'Matrix scope mismatch');same(report.results?.map(r=>r.engine),expectedEngines,'Executed engines');
  const summary={engines:expectedEngines.length,registrationModes:expectedEngines.length*2,nativeGroups:0,compiledRows:0,hostStyleProbes:0,e2eScenarios:0,e2eCheckpoints:0};
  for(const r of report.results){const s=inspectEngine(r,context);summary.nativeGroups+=s.native.checks;summary.compiledRows+=s.compiled.components*s.compiled.modes;summary.hostStyleProbes+=s.compiled.hostStyleProbes;summary.e2eScenarios+=s.e2e.scenarios;summary.e2eCheckpoints+=s.e2e.checkpoints;}
  return summary;
}
export function parseMatrixArgs(args){
  if(!args.length)return {engines:[...engines]};
  if(args.length===1&&args[0].startsWith('--engine=')&&engines.includes(args[0].slice(9)))return {engines:[args[0].slice(9)]};
  if(args[0]==='--review'&&args.length===4&&new Set(args.slice(1)).size===3)return {engines:[...engines],files:args.slice(1)};
  throw Error('Usage: test:browser:matrix -- [--engine=chromium|firefox|webkit | --review <three single-engine JSON reports>]');
}
// Windows PowerShell 5 redirects stdout as UTF-16LE; PowerShell 7 uses UTF-8.
export function decodeReport(bytes){
  return JSON.parse((bytes[0]===255&&bytes[1]===254?bytes.toString('utf16le'):bytes.toString('utf8')).replace(/^\uFEFF/,''));
}
