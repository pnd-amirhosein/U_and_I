import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {e2ePlan} from '../qa/e2e-plan.mjs';
import {inspectE2eReport} from '../qa/e2e-report.mjs';
import {inspectStage,reviewStages} from '../framework/review.mjs';
import {sourceComponents} from '../metadata/audit.mjs';
import {executeWorkflow} from '../qa/e2e-fixture.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const version=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
const tags=sourceComponents(root).map(c=>c.tag).sort();
const fixture=()=>({schema:1,sourceVersion:version,browser:'fixture browser',passed:true,tags,results:['lazy','individual'].map(mode=>({mode,passed:true,scenarios:e2ePlan.map(s=>({id:s.id,registered:tags.length,passed:true,checks:[...s.checks],trusted:{...s.minimum},browserErrors:[]}))}))});
test('reviewed E2E plans use valid source tags and unique ordered checkpoint names',()=>{
  assert.equal(e2ePlan.length,8);assert.equal(new Set(e2ePlan.map(s=>s.id)).size,8);
  for(const s of e2ePlan){assert.ok(s.tags.every(t=>tags.includes(t)));assert.ok(s.checks.length>=4);assert.equal(new Set(s.checks).size,s.checks.length);assert.ok(Object.values(s.minimum).some(n=>n>0));}
});
test('E2E report requires both modes and complete ordered checkpoints',()=>{
  const actual=inspectE2eReport(fixture(),version,tags);assert.equal(actual.scenarios,16);assert.equal(actual.checkpoints,e2ePlan.reduce((n,s)=>n+s.checks.length,0)*2);
  for(const mutate of [r=>r.results.pop(),r=>r.results[1].mode='lazy',r=>r.results[0].scenarios.pop(),r=>r.results[0].scenarios[1].id=r.results[0].scenarios[0].id,r=>r.results[0].scenarios[0].checks.reverse(),r=>r.results[0].scenarios[0].checks.pop()]){const r=fixture();mutate(r);assert.throws(()=>inspectE2eReport(r,version,tags));}
});
test('E2E report rejects untrusted or missing user-action evidence',()=>{
  for(const mutate of [r=>r.results[0].scenarios[0].trusted.click=0,r=>delete r.results[0].scenarios[0].trusted.input,r=>r.results[0].scenarios[0].trusted.key=2.5,r=>r.results[1].scenarios.at(-1).trusted.move=0]){const r=fixture();mutate(r);assert.throws(()=>inspectE2eReport(r,version,tags),/trusted/);}
});
test('E2E report rejects false success, stale version, registration differences and browser errors',()=>{
  for(const mutate of [r=>r.passed=false,r=>r.sourceVersion='0.0.100',r=>r.results[0].scenarios[0].registered=38,r=>r.results[0].scenarios[0].browserErrors.push('failed chunk'),r=>r.results[0].scenarios[0].passed=false,r=>r.results[0].scenarios[0].error='error']){const r=fixture();mutate(r);assert.throws(()=>inspectE2eReport(r,version,tags));}
});
test('aggregate review includes E2E and validates evidence rather than a green flag',()=>{
  assert.ok(reviewStages.some(([command,kind])=>command==='test:browser:e2e'&&kind==='e2e'));
  assert.equal(inspectStage('e2e',fixture(),{version,tags}).scenarios,16);assert.throws(()=>inspectStage('e2e',{schema:1,sourceVersion:version,passed:true},{version,tags}));
});
test('unknown workflow fails before browser execution',async()=>{await assert.rejects(executeWorkflow({},'unknown',[]),/Unknown workflow/);});
test('workflow implementation routes actual actions through browser automation APIs',()=>{
  const src=readFileSync(new URL('../qa/e2e-fixture.mjs',import.meta.url),'utf8');
  for(const api of ['page.click(','.keyboard.press(','.keyboard.type(','.mouse.move(','page.hover(','e.isTrusted'])assert.ok(src.includes(api),api);
  assert.doesNotMatch(src,/\.dispatchEvent\s*\(/); // setup and observations are not synthetic user events
  for(const s of e2ePlan)for(const name of s.checks)assert.ok(src.includes(`check('${name}'`),name);
});
