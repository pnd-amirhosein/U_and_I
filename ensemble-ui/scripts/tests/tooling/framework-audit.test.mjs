import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectReactBarrel, inspectReact, inspectVue, inspectAngular, inspectDeclarations, compareDeclarations, compareWrappers } from '../../_shared/framework-audit.mjs';
const core={'eui-input':{members:{'Prop:value':'','Prop:required':'','Event:valueChange':'','Method:setFocus':''}}};
test('React barrel identifies runtime wrapper exports and rejects duplicate/type-only exports',()=>{
  assert.deepEqual(inspectReactBarrel('export { EuiInput } from "./eui-input.js";'),{'eui-input':{name:'EuiInput',file:'eui-input.ts'}});
  assert.throws(()=>inspectReactBarrel('export type { EuiInput } from "./eui-input.js";'));
  assert.throws(()=>inspectReactBarrel('export { EuiInput } from "./eui-input.js"; export { X } from "./eui-input.js";'));
});
test('React compares DOM event names rather than handler aliases without inventing property parity',()=>{
  const result=inspectReact("export const EuiInput = createComponent({tagName:'eui-input',events:{onValueChange:'valueChange'} as Events,defineCustomElement:defineInput});");
  assert.deepEqual(result['eui-input'].eventMappings,[{handler:'onValueChange',event:'valueChange'}]);
  assert.deepEqual(compareWrappers(core,result,'react').issues,[]);
  assert.ok(!Object.hasOwn(result['eui-input'],'props'));
});
test('Vue separates event props and reports omitted input',()=>{
  const result=inspectVue("export const EuiInput = defineContainer('eui-input',defineInput,['value','valueChange'],['valueChange']);");
  assert.deepEqual(result['eui-input'].props,['value']);
  assert.deepEqual(compareWrappers(core,result,'vue').issues,[{tag:'eui-input',field:'props',missing:['required'],extra:[]}]);
});
test('Angular reads required input objects, proxy inputs, methods and outputs independently',()=>{
  const result=inspectAngular("@ProxyCmp({inputs:['value','required'],methods:['setFocus'],defineCustomElementFn:defineInput}) @Component({selector:'eui-input',inputs:['value',{name:'required',required:true}],outputs:['valueChange']}) export class EuiInput {}");
  assert.deepEqual(compareWrappers(core,result,'angular').issues,[]);
  result['eui-input'].proxyInputs=[];
  assert.deepEqual(compareWrappers(core,result,'angular').issues[0].missing,['required','value']);
});
test('Wrapper comparison reports missing tags, extra tags, stale methods and registration',()=>{
  const result=compareWrappers(core,{'eui-other':{registration:null}},'vue');
  assert.deepEqual(result.issues.map(x=>x.tag),['eui-input','eui-other']);
  const incomplete=compareWrappers(core,{'eui-input':{methods:[],registration:null}},'angular');
  assert.deepEqual(incomplete.issues.map(x=>x.field),['methods','registration']);
});
test('Shared declarations expose missing members independently of wrapper event mappings',()=>{
  const declared=inspectDeclarations('export namespace Components { interface EuiInput { "value"?: string; "setFocus": () => Promise<void>; } }');
  assert.deepEqual(compareDeclarations(core,declared,{'eui-input':'EuiInput'}),[{tag:'eui-input',name:'EuiInput',missing:['required'],extra:[]}]);
  assert.throws(()=>inspectDeclarations('export interface EuiInput {}'));
});
test('Malformed generated source and unsupported dynamic arrays fail visibly',()=>{
  assert.throws(()=>inspectVue('export const EuiInput = defineContainer('),/Cannot parse/);
  assert.throws(()=>inspectVue("export const EuiInput=defineContainer('eui-input',defineInput,props);"),/Expected literal array/);
});
