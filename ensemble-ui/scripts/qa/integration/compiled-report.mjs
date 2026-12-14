import assert from 'node:assert/strict';
const same=(actual,expected,label)=>{
  assert.ok(Array.isArray(actual),`${label}: missing inventory`);
  assert.deepEqual([...actual].sort(),[...expected].sort(),label);
};
// A green boolean alone cannot certify a completed matrix.
export function inspectCompiledReport(report,version,plan){
  assert.equal(report?.schema,1,'Compiled report schema');assert.equal(report.sourceVersion,version,'Compiled report version');
  assert.equal(report.passed,true,'Compiled diagnostic did not pass');
  assert.ok(typeof report.browser==='string'&&report.browser.length,'Browser identity missing');
  const tags=plan.map(r=>r.tag);same(report.tags,tags,'Compiled tags');
  same(report.results?.map(r=>r.mode),['lazy','individual'],'Compiled modes');
  for(const mode of report.results){
    assert.equal(mode.passed,true,mode.mode);assert.equal(mode.registered,tags.length,`${mode.mode}: registration count`);
    assert.deepEqual(mode.browserErrors,[],`${mode.mode}: browser errors`);same(mode.rows?.map(r=>r.tag),tags,`${mode.mode}: completed rows`);
    for(const row of plan){
      const actual=mode.rows.find(r=>r.tag===row.tag),label=`${mode.mode}/${row.tag}`;
      for(const field of ['passed','propertyUpdate','hostStyleProbe','removed','remounted'])assert.equal(actual[field],true,`${label}: ${field}`);
      for(const field of ['methods','slots','eventProbes','methodProbes'])same(actual[field],row[field],`${label}: ${field}`);
      same(actual.properties,row.props,`${label}: properties`);
      assert.equal(actual.popupCleanup,row.popupTarget?true:null,`${label}: popupCleanup`);
      if(row.tag==='eui-side-nav')assert.equal(actual.styleProbe,true,`${label}: styleProbe`);
      assert.equal(actual.error,undefined,`${label}: unexpected error`);
    }
  }
  return {modes:2,components:tags.length,mountCycles:tags.length*4,hostStyleProbes:tags.length*2,propertyPresence:plan.reduce((n,r)=>n+r.props.length,0)*2,methodPresence:plan.reduce((n,r)=>n+r.methods.length,0)*2,slotPlacements:plan.reduce((n,r)=>n+r.slots.length,0)*2,eventProbes:plan.reduce((n,r)=>n+r.eventProbes.length,0)*2,methodProbes:plan.reduce((n,r)=>n+r.methodProbes.length,0)*2,popupCleanups:plan.filter(r=>r.popupTarget).length*2};
}
