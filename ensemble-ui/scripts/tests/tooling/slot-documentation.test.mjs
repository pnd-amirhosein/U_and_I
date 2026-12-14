import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { inspectDocumentationSource, sourceComponents } from '../../metadata/audit.mjs';
import { compareSlotDocumentation } from '../../metadata/slot-docs.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
function fixture(doc, jsx) {
  return inspectDocumentationSource('demo.tsx', `/**\n${doc}\n*/\n@Component({tag:'eui-demo'}) class Demo { render() { return ${jsx}; } }`);
}
const sample = fixture(' * @slot - Label content.\n * @slot body - Body content.', '<div><slot/><slot name="body"/><slot name="body"/></div>');
const manifest = () => ({'eui-demo':{slots:structuredClone(sample[0].slotDocumentation)}});

test('literal default and named slots match JSDoc and repeated outlets are deduplicated', () => {
  assert.deepEqual(sample[0].slotDocumentation,[{name:'',description:'Label content.'},{name:'body',description:'Body content.'}]);
  assert.deepEqual(sample[0].slots,['(default)','body']);
});
test('unknown and duplicate slot documentation cannot invent or obscure a contract', () => {
  assert.throws(()=>fixture(' * @slot other - Wrong.','<slot/>'),/Undeclared @slot/);
  assert.throws(()=>fixture(' * @slot - One.\n * @slot - Two.','<slot/>'),/Duplicate @slot/);
});
test('nonliteral slot names and malformed descriptions fail explicitly', () => {
  assert.throws(()=>fixture('','<slot name={name}/>'),/Unsupported slot name/);
  assert.throws(()=>fixture(' * @slot body','<slot name="body"/>'),/Invalid @slot/);
});
test('missing descriptions fail even when source and manifest agree', () => {
  const source=fixture('','<slot/>');
  const result=compareSlotDocumentation(source,{'eui-demo':{slots:source[0].slotDocumentation}});
  assert.deepEqual(result.missingDescriptions,['eui-demo.(default)']); assert.equal(result.passed,false);
});
test('slot reference catches absent, extra, duplicate, reordered and stale records', () => {
  assert.equal(compareSlotDocumentation(sample,manifest()).passed,true);
  for(const mutate of [s=>delete s.slots,s=>s.slots.pop(),s=>s.slots.push(s.slots[0]),s=>s.slots.reverse(),s=>s.slots[0].description='Old',s=>s.slots[0].name='other']) {
    const m=manifest(); mutate(m['eui-demo']); assert.deepEqual(compareSlotDocumentation(sample,m).differences,['eui-demo']);
  }
  const empty=fixture('','<div/>'); assert.equal(compareSlotDocumentation(empty,{'eui-demo':{slots:[]}}).passed,true);
  assert.equal(compareSlotDocumentation(empty,{'eui-demo':{}}).passed,false);
});
test('actual source documents 14 distinct outlets across 11 components with exact API inventory parity', () => {
  const source=sourceComponents(root); const slots=source.flatMap(c=>c.slotDocumentation);
  assert.equal(slots.length,14); assert.equal(source.filter(c=>c.slots.length).length,11);
  assert.equal(slots.filter(s=>s.name==='').length,7);
  for(const c of source) assert.deepEqual(c.slotDocumentation.map(s=>s.name||'(default)').sort(),c.slots);
  assert.ok(slots.every(s=>s.description));
  assert.match(source.find(c=>c.tag==='eui-radio-group').slotDocumentation[0].description,/nearest group/);
});
test('all no-slot components have explicit empty inventories; named slots are not default content', () => {
  const source=sourceComponents(root);
  const components=Object.fromEntries(source.map(c=>[c.tag,{slots:c.slotDocumentation}]));
  const result=compareSlotDocumentation(source,components);
  assert.equal(result.passed,true); assert.equal(result.namedSlots,7); assert.equal(result.defaultSlots,7);
  assert.equal(source.filter(c=>!c.slotDocumentation.length).length,28);
  assert.deepEqual(components['eui-dialogue'].slots.map(s=>s.name),['body','footer']);
  assert.deepEqual(components['eui-side-nav'].slots.map(s=>s.name),['bottom','middle','top']);
});
