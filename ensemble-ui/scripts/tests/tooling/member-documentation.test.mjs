import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { inspectDocumentationSource, sourceComponents } from '../../metadata/audit.mjs';
import { compareMemberDocumentation } from '../../metadata/member-docs.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
function fixture(members) {
  return inspectDocumentationSource('demo.tsx', `@Component({tag:'eui-demo'}) class Demo {\n${members}\n}`);
}
const sample = fixture(`/** Selection request. */
@Event({eventName:'selected-item', bubbles:false, composed:true, cancelable:false}) selected?: EventEmitter<Item | null>;
/** Clear selection. */
@Method() async clear(value?: string): Promise<void> {}`);
const manifest = () => ({'eui-demo':{events:sample[0].members.Event.map(m=>m.documentation), methods:sample[0].members.Method.map(m=>m.documentation)}});
test('event metadata retains declared name, DOM alias, payload and explicit propagation',()=>{
  assert.deepEqual(sample[0].members.Event[0].documentation,{name:'selected',event:'selected-item',detailType:'Item | null',bubbles:false,composed:true,cancelable:false,description:'Selection request.',deprecated:false});
});
test('default event propagation and omitted generic remain distinct from explicit void',()=>{
  const events=fixture('/** Action. */\n@Event() a: EventEmitter;\n/** Action. */\n@Event() b: EventEmitter<void>;')[0].members.Event;
  assert.equal(events[0].documentation.detailType,null);
  assert.equal(events[1].documentation.detailType,'void');
  for(const {documentation:d} of events) assert.ok(d.bubbles && d.composed && d.cancelable);
});
test('unsupported decorator expressions fail rather than invent event configuration',()=>{
  for(const options of ['options','{bubbles:flag}','{...options}','{eventName:alias}']) assert.throws(()=>fixture(`@Event(${options}) value: EventEmitter<string>;`),/Unsupported event option/);
});
test('method metadata retains parameter declarations, asynchronous return type and no implementation',()=>{
  assert.deepEqual(sample[0].members.Method[0].documentation,{name:'clear',signature:'clear(value?: string): Promise<void>',parameters:['value?: string'],returnType:'Promise<void>',async:true,description:'Clear selection.',deprecated:false});
});
test('member parity rejects missing arrays, duplicates, unknown members and stale metadata',()=>{
  assert.equal(compareMemberDocumentation(sample,manifest()).passed,true);
  const mutations=[m=>delete m.events,m=>m.events.push(m.events[0]),m=>m.events.push({...m.events[0],name:'extra'}),m=>m.events[0].detailType='number',m=>m.events[0].event='wrong',m=>m.events[0].cancelable=true,m=>m.events[0].description='old',m=>m.methods[0].signature='clear()',m=>m.methods[0].returnType='void',m=>m.methods[0].async=false,m=>m.methods=[]];
  for(const mutate of mutations){const m=structuredClone(manifest());mutate(m['eui-demo']);assert.equal(compareMemberDocumentation(sample,m).passed,false);}
});
test('missing descriptive prose fails even with matching extracted data',()=>{
  const source=fixture('/** @deprecated Use valueChange. */\n@Event() old: EventEmitter<string>;\n@Method() async run(): Promise<void> {}');
  const m={'eui-demo':{events:source[0].members.Event.map(e=>e.documentation),methods:source[0].members.Method.map(e=>e.documentation)}};
  const r=compareMemberDocumentation(source,m); assert.equal(r.passed,false);assert.deepEqual(r.events.missingDescriptions,['eui-demo.old']);assert.deepEqual(r.methods.missingDescriptions,['eui-demo.run']);assert.equal(m['eui-demo'].events[0].deprecated,true);
});
test('actual source includes every decorated event and async method with complete descriptions',()=>{
  const source=sourceComponents(root); const events=source.flatMap(c=>c.members.Event);const methods=source.flatMap(c=>c.members.Method);
  assert.equal(events.length,49);assert.equal(methods.length,24);assert.ok(events.every(e=>e.documentation.description));assert.ok(methods.every(m=>m.documentation.description && m.documentation.async && m.documentation.returnType.startsWith('Promise<')));
  const chips=source.find(c=>c.tag==='eui-chips');assert.match(chips.members.Event.find(e=>e.name==='itemSelected').documentation.description,/does not emit/);
  assert.equal(source.find(c=>c.tag==='eui-checkbox').members.Event[0].documentation.cancelable,true);
});
