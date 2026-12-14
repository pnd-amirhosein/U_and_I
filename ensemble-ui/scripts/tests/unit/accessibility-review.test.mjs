import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { auditAccessibility } from '../../validation/audit-accessibility.mjs';
import { inventory } from '../../_shared/api-contracts.mjs';
import { verifyAccessibility, checkAccessibilityReview, inspectAngularFormContract } from '../../validation/verify-accessibility.mjs';
import { root } from '../helpers/component-source.mjs';
const read = file=>readFileSync(join(root,file),'utf8');
const review = JSON.parse(read('scripts/validation/accessibility-review.json'));
const report = auditAccessibility(root), api = inventory(root);
const accessor = read('angular-build/forms/src/value-accessor.ts'), bridge = read('angular-build/forms/src/value-bridge.ts');
const angular = inspectAngularFormContract(accessor,bridge);
const check = (r=review,a=report,p=api,g=angular)=>checkAccessibilityReview(r,a,p,g);

test('all 39 registrations have reviewed source contracts, without a conformance claim',()=>{
  assert.deepEqual(verifyAccessibility(root),{reviewed:39,formAssociated:9,nativeFields:3,angular:11});
  assert.deepEqual(check(),[]);
});
test('new and removed registrations require explicit review rather than silently updating a count',()=>{
  const r=structuredClone(review); delete r.components['eui-button'];
  r.components['eui-unknown']={kind:'presentation',review:'passive',followUp:'review'};
  assert.deepEqual(check(r),['eui-button: missing review','eui-unknown: stale review']);
});
test('loss of a reviewed native semantic element or explicit role is detected',()=>{
  const a=structuredClone(report);
  a.components.find(c=>c.tag==='eui-input').elements=[];
  a.components.find(c=>c.tag==='eui-tab').elements.forEach(e=>e.attrs=e.attrs.filter(x=>x.name!=='role'));
  const issues=check(review,a);
  assert.ok(issues.includes('eui-input: reviewed native element missing: input'));
  assert.ok(issues.includes('eui-tab: reviewed JSX role missing: tab'));
  assert.ok(issues.includes('eui-tab: reviewed JSX role missing: tablist'));
});
test('form ownership cannot disappear or migrate to an unreviewed component',()=>{
  const a=structuredClone(report);
  a.components.find(c=>c.tag==='eui-checkbox').formAssociated=null;
  a.components.find(c=>c.tag==='eui-badge').formAssociated='true';
  assert.ok(check(review,a).includes('eui-checkbox: form association changed'));
  assert.ok(check(review,a).includes('eui-badge: form association changed'));
});
test('form internals, reflected ownership, callbacks and shared submission are enforced',()=>{
  const a=structuredClone(report), p=structuredClone(api), c=a.components.find(c=>c.tag==='eui-chips');
  c.internals=[]; c.calls=c.calls.filter(x=>!['form-member','form-sync'].includes(x.kind));
  delete p.components['eui-chips'].members['Prop:name'];
  const issues=check(review,a,p);
  for(const reason of ['expected one @AttachInternals','missing reflected name property','missing formResetCallback','missing formDisabledCallback','missing compound submission sync']) assert.ok(issues.includes(`eui-chips: ${reason}`));
});
test('Angular adapter coverage matches all three bindings and the bridge registry exactly',()=>{
  const g=inspectAngularFormContract(accessor.replace('eui-chips[ngModel]','eui-radio[ngModel]'),bridge.replace("'eui-chips'", "'eui-radio'"));
  assert.ok(check(review,report,api,g).includes('Angular directive binding selectors differ from reviewed controls'));
  assert.ok(check(review,report,api,g).includes('Angular value bridge formTags differ from reviewed controls'));
  const p=structuredClone(api);delete p.components['eui-chips'].members['Event:valueChange'];
  assert.ok(check(review,report,p).includes('eui-chips: Angular binding requires form ownership and valueChange'));
});
test('Angular contract reads the directive literal, not comments or unrelated strings',()=>{
  const g=inspectAngularFormContract(accessor+"\n// eui-radio[ngModel]\nconst ignored='eui-badge[formControl]';",bridge);
  assert.deepEqual(g,angular);
  assert.throws(()=>inspectAngularFormContract(accessor.replace("selector: 'eui-input", "selector: unknown + 'eui-input"),bridge),/Expected literal Angular selector/);
});
test('verification runs before cleanup and the review is documented without weakening existing gates',()=>{
  const pkg=JSON.parse(read('package.json'));
  assert.equal(pkg.scripts['verify:accessibility'],'node scripts/validation/verify-accessibility.mjs');
  assert.ok(pkg.scripts['build:prepare'].indexOf('verify:accessibility')<pkg.scripts['build:prepare'].indexOf('npm run clean'));
  assert.ok(pkg.scripts['test:unit'].includes('accessibility-review.test.mjs'));
  assert.ok(pkg.files.includes('docs/ACCESSIBILITY-COMPATIBILITY.md'));
  assert.equal(pkg.scripts['test:browser:a11y'],'node scripts/qa/accessibility/test-accessibility-browser.mjs');
});
