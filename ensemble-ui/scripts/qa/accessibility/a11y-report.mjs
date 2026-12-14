import assert from 'node:assert/strict';
import {a11yCases,a11yProfiles,a11yScenes,contrastTargets,manualItems} from './a11y-plan.mjs';
import {textContrast} from './a11y-contrast.mjs';
import {launchMode,playwrightVersion} from '../browser-adapter.mjs';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function inspectReflow(data,profile){
  assert.equal(data?.width,profile.width,'Viewport width');
  assert.ok(Number.isFinite(data.documentScrollWidth)&&data.documentScrollWidth<=profile.width+1,'Document horizontal overflow');
  assert.ok(data.mainWidth>0&&data.mainScrollWidth<=data.mainWidth+1,'Main horizontal overflow');
  assert.ok(Array.isArray(data.controls)&&data.controls.length>1,'Missing control geometry');
  for(const r of data.controls)assert.ok(Number.isFinite(r.left)&&Number.isFinite(r.right)&&r.width>0&&r.left>=-1&&r.right<=profile.width+1&&r.scrollWidth<=r.clientWidth+1,`Control overflow: ${r.tag}`);
}
export function inspectA11yReport(report,version,artifactDigest){
  assert.equal(report?.schema,1);assert.equal(report.sourceVersion,version);assert.equal(report.passed,true);assert.equal(report.error,undefined);assert.equal(report.cleanupError,undefined);assert.equal(report.freshnessVerified,false);
  assert.ok(hex(report.artifactDigest)&&hex(report.fixtureDigest),'Missing digests');if(artifactDigest)assert.equal(report.artifactDigest,artifactDigest,'Build digest mismatch');
  assert.equal(report.engine,'chromium');assert.equal(report.launchMode,launchMode('chromium'));assert.equal(report.playwrightVersion,playwrightVersion);assert.ok(typeof report.browser==='string'&&report.browser.length>0);assert.ok(['os','arch','release'].every(k=>typeof report.platform?.[k]==='string'&&report.platform[k]));
  assert.equal(report.build?.passed,true);assert.equal(report.build.artifactDigest,report.artifactDigest);assert.equal(report.build.sourceVersion,version);assert.equal(report.sameArtifacts,true);assert.equal(report.sameFixtures,true);
  assert.ok(Array.isArray(report.tags)&&report.tags.length===39&&new Set(report.tags).size===39&&report.tags.every(t=>/^eui-[a-z0-9-]+$/.test(t)));assert.ok(a11yScenes.every(s=>s.tags.every(t=>report.tags.includes(t))));
  assert.deepEqual(report.rows?.map(r=>r.id),a11yCases.map(c=>c.id),'Exact case inventory');let checks=0,contrasts=0;
  for(const [i,c] of a11yCases.entries()){
    const row=report.rows[i];assert.equal(row.passed,true,c.id);assert.equal(row.error,undefined);assert.equal(row.registered,39);assert.deepEqual(row.checks,c.checks);assert.deepEqual(row.browserErrors,[]);assert.ok(Number.isSafeInteger(row.trustedKeys)&&row.trustedKeys>=2,'Missing trusted keyboard evidence');
    inspectReflow(row.reflow,c.profile);checks+=row.checks.length;
    if(c.checks.includes('text-contrast')){
      assert.deepEqual(row.contrast?.map(s=>s.target),contrastTargets);
      for(const s of row.contrast){const result=textContrast(s);assert.equal(s.ratio,result.ratio);assert.equal(s.minimum,result.minimum);assert.equal(s.passed,true);assert.equal(result.passed,true,`Contrast: ${s.target}`);contrasts++;}
    }else assert.deepEqual(row.contrast,[]);
    if(c.profile.forcedColors==='active')assert.equal(row.forcedColorsActive,true);else assert.equal(row.forcedColorsActive,false);
  }
  return {cases:a11yCases.length,profiles:a11yProfiles.length,scenes:a11yScenes.length,modes:2,checks,contrastSamples:contrasts,forcedColorsCases:a11yCases.filter(c=>c.profile.forcedColors==='active').length,reflow320Cases:a11yCases.filter(c=>c.profile.width===320).length};
}
export function manualTemplate(version){return {schema:1,sourceVersion:version,reviewer:'',environment:'',items:manualItems.map(({id,title,procedure})=>({id,title,procedure,status:'not-run',evidence:''}))};}
export function inspectManualReview(review,version){
  assert.equal(review?.schema,1);assert.equal(review.sourceVersion,version);assert.ok(typeof review.reviewer==='string'&&review.reviewer.trim(),'Reviewer required');assert.ok(typeof review.environment==='string'&&review.environment.trim(),'Environment required');
  assert.deepEqual(review.items?.map(r=>r.id),manualItems.map(r=>r.id));
  for(const item of review.items){assert.ok(['pass','fail','not-run'].includes(item.status),'Unknown manual status');assert.ok(typeof item.evidence==='string'&&item.evidence.trim(),`Record observations or explicit reason: ${item.id}`);}
  const summary=Object.fromEntries(['pass','fail','not-run'].map(s=>[s,review.items.filter(r=>r.status===s).length]));
  const required=['keyboard','zoom','contrast'];
  const missingRequired=required.filter(id=>review.items.find(i=>i.id===id).status!=='pass');
  return {passed:summary.fail===0&&missingRequired.length===0,complete:summary['not-run']===0,summary,missingRequired,scope:'Human-reported evidence only. Keyboard, zoom and contrast require pass; unavailable OS contrast or assistive technology remain explicit gaps, not passes.'};
}
