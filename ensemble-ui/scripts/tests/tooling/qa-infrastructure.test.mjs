import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { inspectInventory, registeredFiles } from '../../qa/core/inventory.mjs';
import { withDeadline, waitForCondition } from '../../qa/deadline.mjs';
import { inspectNodeResult } from '../../qa/core/results.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
test('all registered node tests and separately runnable diagnostics have a reviewed layer',()=>{
  const r=inspectInventory(root,{includeConsumers:false});assert.equal(r.consumerInventoryChecked,false);assert.deepEqual(r.differences,[]);assert.equal(r.passed,true);
  assert.equal(r.totals.testFiles,registeredFiles(pkg,'tooling').length+registeredFiles(pkg,'unit').length);
  assert.equal(r.totals.components,39);assert.equal(r.components.reduce((n,c)=>n+c.props,0),336);
  assert.equal(r.components.reduce((n,c)=>n+c.events,0),49);assert.equal(r.components.reduce((n,c)=>n+c.methods,0),24);
  assert.equal(r.components.reduce((n,c)=>n+c.slots,0),14);
  assert.equal(r.totals.representativeNativeFixtures,14);assert.ok(r.components.every(c=>c.compiledBehavior==='not-measured-by-this-audit'));
});
test('test registration rejects duplicated paths and hidden extra arguments',()=>{
  const p={scripts:{'test:tooling':'node --test scripts/tests/tooling/a.test.mjs scripts/tests/tooling/a.test.mjs'}};
  assert.throws(()=>registeredFiles(p,'tooling'),/Duplicate/);
  p.scripts['test:tooling']='node --test --test-only scripts/tests/tooling/a.test.mjs';assert.throws(()=>registeredFiles(p,'tooling'),/Unsupported/);
});
test('deadline resolves a successful task and preserves an underlying error',async()=>{
  assert.equal(await withDeadline(()=>42,'success',50),42);
  await assert.rejects(withDeadline(()=>{throw Error('original');},'error',50),/original/);
});
test('deadline fails a never-settling task with its contextual label',async()=>{
  await assert.rejects(withDeadline(()=>new Promise(()=>{}),'eui-input render',10),/10ms: eui-input render/);
  await assert.rejects(withDeadline(()=>42,'invalid',0),/Invalid deadline/);
});
test('condition polling waits only until ready and preserves thrown errors',async()=>{
  let time=0,attempts=0;const options={timeoutMs:100,intervalMs:10,clock:()=>time,sleep:async ms=>{time+=ms;}};
  await waitForCondition(()=>++attempts===3,'ready',options);assert.equal(time,20);
  await assert.rejects(waitForCondition(()=>{throw Error('selector');},'bad',options),/selector/);
});
test('condition polling respects the remaining timeout and names the failed condition',async()=>{
  let time=0;await assert.rejects(waitForCondition(()=>false,'rendered editor',{timeoutMs:25,intervalMs:10,clock:()=>time,sleep:async ms=>{time+=ms;}}),/25ms: rendered editor/);assert.equal(time,25);
});
const file='scripts/tests/tooling/a.test.mjs';
const counts={tests:1,passed:1,failed:0,cancelled:0,skipped:0,todo:0};
const summary=(file,counts,success=true)=>({type:'test:summary',file,counts,success});
const result=(events,status=0)=>({stdout:events.map(e=>JSON.stringify(e)).join('\n'),status,signal:null});
const complete=()=>[summary(join(root,file),{...counts}),summary(null,{...counts})];
test('strict result parsing requires overall and every expected file summary',()=>{
  assert.equal(inspectNodeResult(root,[file],result(complete())).passed,true);
  for(const rows of [[complete()[1]],complete().slice(0,1),[...complete(),complete()[0]]])assert.equal(inspectNodeResult(root,[file],result(rows)).passed,false);
});
test('strict result parsing rejects skips, todos, cancellations, failures and mismatched totals',()=>{
  for(const k of ['skipped','todo','cancelled','failed']){
    const c={...counts,passed:0,[k]:1};assert.equal(inspectNodeResult(root,[file],result([summary(join(root,file),c),summary(null,c)])).passed,false,k);
  }
  const rows=complete();rows[0].counts.tests=2;assert.equal(inspectNodeResult(root,[file],result(rows)).passed,false);
});
test('strict result parsing rejects malformed output, timeout and missing coverage evidence',()=>{
  assert.equal(inspectNodeResult(root,[file],{stdout:'not JSON',status:0}).passed,false);
  assert.equal(inspectNodeResult(root,[file],{...result(complete()),error:Error('ETIMEDOUT')}).passed,false);
  assert.equal(inspectNodeResult(root,[file],result(complete(),1)).passed,false);
  assert.equal(inspectNodeResult(root,[file],result(complete()),{coverage:true}).passed,false);
});
test('coverage report keeps measured file inventory and rejects absent coverage',()=>{
  const coverage={type:'test:coverage',files:[{path:join(root,'scripts/qa/deadline.mjs'),totalLineCount:20,coveredLineCount:10}],totals:{totalLineCount:20,coveredLineCount:10}};
  const r=inspectNodeResult(root,[file],result([...complete(),coverage]),{coverage:true});assert.equal(r.passed,true);assert.equal(r.coverage.files[0].path,'scripts/qa/deadline.mjs');
});
