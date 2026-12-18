import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { root } from '../helpers/component-source.mjs';
import { sourceComponents, auditDocumentation } from '../../metadata/audit.mjs';
import { readCatalog } from '../../metadata/catalog.mjs';
import { validateRecipes, readRecipes, buildExamples, renderExampleGuide, compareExampleReference, frameworks, examplePath, exampleGuidePath, exampleIntroPath } from '../../metadata/example-reference.mjs';

const source=sourceComponents(root), catalog=readCatalog(root,source.map(c=>c.tag));
const recipes=readRecipes(root,catalog,source), examples=buildExamples(recipes,catalog);
const manifest=JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
const intro=readFileSync(join(root,exampleIntroPath),'utf8').replaceAll('\r\n','\n');
const changed=mutate=>{const r=structuredClone(recipes);mutate(r);return r;};
const code=(tag,framework)=>examples[tag].find(r=>r.framework===framework).code;

test('all 30 primary components have exactly one example per framework; supporting tags have none',()=>{
  assert.equal(Object.keys(examples).length,39);
  assert.equal(Object.values(examples).flat().length,120);
  for(const [tag,rows] of Object.entries(examples)) assert.deepEqual(rows.map(r=>r.framework),catalog[tag].role==='primary'?frameworks:[]);
  assert.equal(Object.keys(recipes).length,30);
});
test('missing, extra, supporting and mismatched root recipes fail explicitly',()=>{
  for (const [mutate,match] of [
    [r=>delete r['eui-button'],/missing/],
    [r=>r['eui-unknown']=r['eui-button'],/extra/],
    [r=>r['eui-year']=r['eui-calendar'],/extra/],
    [r=>r['eui-button'].node.tag='eui-badge',/Invalid example recipe/],
  ]) assert.throws(()=>validateRecipes(changed(mutate),catalog,source),match);
});
test('unknown property names, malformed expressions and undocumented events fail recipe validation',()=>{
  for(const [mutate,match] of [
    [r=>r['eui-button'].node.props.foo='true',/Unknown example property/],
    [r=>r['eui-button'].node.props.size='"md"; alert(1)',/Invalid example syntax|single example expression/],
    [r=>r['eui-button'].event.name='valueChange',/Unknown example event/],
    [r=>r['eui-input'].event.prop='disabled',/Invalid example event update/],
  ]) assert.throws(()=>validateRecipes(changed(mutate),catalog,source),match);
});
test('invalid named slots, default content and supporting children fail explicitly',()=>{
  for(const [mutate,match] of [
    [r=>r['eui-dialogue'].node.children[0].attrs.slot='header',/Unknown example slot/],
    [r=>r['eui-dropdown'].node.text='Invalid',/Missing default slot/],
    [r=>r['eui-radio-group'].node.children[0].tag='eui-year',/Supporting component/],
    [r=>r['eui-side-nav'].node.children[0].children[0].attrs.slot='middle',/direct component children/],
  ]) assert.throws(()=>validateRecipes(changed(mutate),catalog,source),match);
});
test('framework examples preserve complex bindings and registration boundaries',()=>{
  assert.match(code('eui-calendar','native'),/await defineCustomElements\(window\)[\s\S]*element\.calendarEvents = \[\{ startDate: new Date/);
  assert.match(code('eui-calendar','react'),/calendarEvents=\{calendarEvents\}/);
  assert.match(code('eui-calendar','angular'),/\[calendarEvents\]="calendarEvents"/);
  assert.match(code('eui-calendar','vue'),/:calendarEvents="calendarEvents"/);
  for(const f of frameworks.slice(1)) assert.doesNotMatch(code('eui-calendar',f),/ensemble-ui\/loader|import \{ CalendarViewEnum/);
  for(const f of frameworks) assert.match(code('eui-auto-complete',f),/async \(query: string\)/);
});
test('controlled ownership and snackbar visibility use framework-appropriate state updates',()=>{
  assert.match(code('eui-input','native'),/element\.value = event\.detail/);
  assert.match(code('eui-input','react'),/onValueChange=\{handleEvent\}/);
  assert.match(code('eui-input','react'),/setValue\(\(event as CustomEvent/);
  assert.match(code('eui-input','angular'),/\(valueChange\)="handleEvent\(\$event\)"/);
  assert.match(code('eui-input','vue'),/value\.value = \(event as CustomEvent/);
  for(const [f,expected] of [['native','element.open = false'],['react','setOpen(false)'],['angular','this.open = false'],['vue','open.value = false']]) assert.ok(code('eui-snackbar',f).includes(expected));
});
test('composition preserves native slot attributes, child wrapper imports and React className',()=>{
  for(const f of frameworks.slice(1)) assert.match(code('eui-dialogue',f),/slot="body"[\s\S]*slot="footer"/);
  assert.match(code('eui-dialogue','native'),/setAttribute\("slot", "body"\)/);
  assert.match(code('eui-radio-group','react'),/import \{ EuiRadioGroup, EuiRadio \}/);
  assert.match(code('eui-radio-group','angular'),/imports: \[EuiRadioGroup, EuiRadio\]/);
  assert.match(code('eui-side-nav','react'),/className="item"/);
  assert.match(code('eui-side-nav','vue'),/class="item"/);
});
test('generated reference and published examples are deterministic and stale or missing records fail',t=>{
  assert.deepEqual(buildExamples(recipes,catalog),examples);
  const report=compareExampleReference(root,catalog,source,manifest);
  assert.equal(report.passed,true);assert.equal(report.total,120);
  assert.deepEqual(report.frameworks,{native:30,react:30,angular:30,vue:30});
  for(const mutate of [m=>delete m.components['eui-button'].examples,m=>m.components['eui-year'].examples.push(examples['eui-button'][0]),m=>m.components['eui-input'].examples[0].code+='\n// stale']) {
    const m=structuredClone(manifest); mutate(m); assert.equal(compareExampleReference(root,catalog,source,m).passed,false);
  }
  const dir=mkdtempSync(join(tmpdir(),'eui-examples-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const [file,value] of [[examplePath,JSON.stringify(recipes)],[exampleIntroPath,intro],[exampleGuidePath,renderExampleGuide(examples,intro)]]) {const p=join(dir,file);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,value);}
  assert.equal(compareExampleReference(dir,catalog,source,manifest).passed,true);
  writeFileSync(join(dir,exampleGuidePath),'stale');assert.equal(compareExampleReference(dir,catalog,source,manifest).guideMatches,false);
  assert.equal(auditDocumentation(root).exampleReference.passed,true);
});
