import assert from 'node:assert/strict';
import {e2ePlan} from './e2e-plan.mjs';
const same=(a,b,label)=>{assert.ok(Array.isArray(a),label);assert.deepEqual([...a].sort(),[...b].sort(),label);};
export function inspectE2eReport(report,version,tags){
  assert.equal(report?.schema,1,'E2E schema');assert.equal(report.sourceVersion,version,'E2E version');assert.equal(report.passed,true,'E2E diagnostic failed');
  assert.ok(typeof report.browser==='string'&&report.browser.length,'E2E browser');same(report.tags,tags,'E2E registration tags');
  same(report.results?.map(r=>r.mode),['lazy','individual'],'E2E modes');
  for(const mode of report.results){
    assert.equal(mode.passed,true,mode.mode);same(mode.scenarios?.map(r=>r.id),e2ePlan.map(r=>r.id),'E2E scenarios');
    for(const scenario of e2ePlan){
      const row=mode.scenarios.find(r=>r.id===scenario.id),label=`${mode.mode}/${row.id}`;
      assert.equal(row.passed,true,label);assert.equal(row.registered,tags.length,`${label}: registration`);
      assert.deepEqual(row.browserErrors,[],`${label}: browser errors`);assert.equal(row.error,undefined,`${label}: unexpected error`);
      assert.deepEqual(row.checks,scenario.checks,`${label}: completed checkpoints`);
      for(const [key,min] of Object.entries(scenario.minimum))assert.ok(Number.isSafeInteger(row.trusted?.[key])&&row.trusted[key]>=min,`${label}: trusted ${key}`);
    }
  }
  return {modes:2,scenarios:e2ePlan.length*2,checkpoints:e2ePlan.reduce((n,s)=>n+s.checks.length,0)*2,coveredTags:new Set(e2ePlan.flatMap(s=>s.tags)).size};
}
