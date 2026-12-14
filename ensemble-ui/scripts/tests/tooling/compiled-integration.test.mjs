import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {sourceComponents} from '../../metadata/audit.mjs';
import {readCatalog} from '../../metadata/catalog.mjs';
import {readRecipes} from '../../metadata/example-reference.mjs';
import {makeCompiledPlan,supportingProps} from '../../qa/integration/compiled-plan.mjs';
import {inspectCompiledReport} from '../../qa/integration/compiled-report.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),source=sourceComponents(root),catalog=readCatalog(root,source.map(c=>c.tag)),recipes=readRecipes(root,catalog,source),plan=makeCompiledPlan(source,catalog,recipes);
const sum=k=>plan.reduce((n,r)=>n+r[k].length,0);
test('compiled fixture plan covers all primary and supporting registrations, public members and slots',()=>{
  assert.equal(plan.length,39);assert.equal(plan.filter(r=>r.role==='primary').length,30);assert.equal(plan.filter(r=>r.role==='supporting').length,9);
  assert.equal(sum('props'),336);assert.equal(sum('methods'),24);assert.equal(sum('events'),49);assert.equal(sum('slots'),14);
  assert.equal(sum('eventProbes'),7);assert.equal(sum('methodProbes'),24);
});
test('compiled plan rejects missing registrations, stale source slots and missing primary recipes',()=>{
  assert.throws(()=>makeCompiledPlan(source.slice(1),catalog,recipes),/selector inventory/);
  const changed=structuredClone(source);changed.find(c=>c.tag==='eui-input').slotDocumentation.push({name:'new'});assert.throws(()=>makeCompiledPlan(changed,catalog,recipes),/slot target mismatch/);
  const missing={...recipes};delete missing['eui-button'];assert.throws(()=>makeCompiledPlan(source,catalog,missing),/recipe inventory/);
});
test('supporting fixture values retain real, independent dates and arrays',()=>{
  const a=supportingProps('eui-day-view'),b=supportingProps('eui-day-view');assert.ok(a.selectedDate instanceof Date);assert.notEqual(a.selectedDate,b.selectedDate);assert.notEqual(a.calendarEvents,b.calendarEvents);assert.ok(a.calendarEvents[0].startDate instanceof Date);assert.throws(()=>supportingProps('eui-icon'),/Missing supporting/);
});
const version='0.0.100';
function evidence(){return {schema:1,sourceVersion:version,browser:'Synthetic browser fixture (not executed)',passed:true,tags:plan.map(r=>r.tag),results:['lazy','individual'].map(mode=>({mode,registered:39,passed:true,browserErrors:[],rows:plan.map(r=>({tag:r.tag,passed:true,properties:[...r.props],methods:[...r.methods],slots:[...r.slots],eventProbes:[...r.eventProbes],methodProbes:[...r.methodProbes],propertyUpdate:true,hostStyleProbe:true,removed:true,remounted:true,popupCleanup:r.popupTarget?true:null,...(r.tag==='eui-side-nav'?{styleProbe:true}:{})}))}))};}
test('complete-shaped synthetic report is reconciled against the independent source plan',()=>{
  assert.deepEqual(inspectCompiledReport(evidence(),version,plan),{modes:2,components:39,mountCycles:156,hostStyleProbes:78,propertyPresence:672,methodPresence:48,slotPlacements:28,eventProbes:14,methodProbes:48,popupCleanups:10});
});
test('compiled report rejects a registration-only result or missing or duplicate component rows',()=>{
  for(const change of [r=>r.results[0].rows=[],r=>r.results[0].rows.pop(),r=>r.results[0].rows.push(r.results[0].rows[0]),r=>r.results.pop()]){const r=evidence();change(r);assert.throws(()=>inspectCompiledReport(r,version,plan));}
});
test('compiled report rejects missing properties, methods, slots or selected runtime probes',()=>{
  for(const field of ['properties','methods','slots','eventProbes','methodProbes']){const r=evidence();r.results[1].rows.find(row=>row[field].length)[field].pop();assert.throws(()=>inspectCompiledReport(r,version,plan),new RegExp(field));}
});
test('compiled report rejects failed updates, removals, remounts, browser errors and stale versions',()=>{
  for(const field of ['propertyUpdate','hostStyleProbe','removed','remounted','passed']){const r=evidence();r.results[1].rows[0][field]=false;assert.throws(()=>inspectCompiledReport(r,version,plan),new RegExp(field));}
  const r=evidence();r.results[1].browserErrors.push('chunk 404');assert.throws(()=>inspectCompiledReport(r,version,plan),/browser errors/);assert.throws(()=>inspectCompiledReport(evidence(),'0.0.99',plan),/version/);
});

test('compiled report requires removal of detached popup DOM for each popup owner',()=>{const r=evidence();r.results[0].rows.find(row=>row.popupCleanup===true).popupCleanup=false;assert.throws(()=>inspectCompiledReport(r,version,plan),/popupCleanup/);});


test('compiled report requires Side Nav measured-host and panel-style regression evidence in both modes',()=>{
  for(const mode of [0,1]){const r=evidence();delete r.results[mode].rows.find(row=>row.tag==='eui-side-nav').styleProbe;assert.throws(()=>inspectCompiledReport(r,version,plan),/styleProbe/);}
});


test('compiled report cannot accept a successful row without styled host evidence',()=>{
  for(const tag of ['eui-chips','eui-dropdown','eui-calendar-header','eui-icon']){
    const r=evidence();delete r.results[0].rows.find(row=>row.tag===tag).hostStyleProbe;
    assert.throws(()=>inspectCompiledReport(r,version,plan),/hostStyleProbe/);
  }
});
