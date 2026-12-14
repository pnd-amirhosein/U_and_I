import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { inspectDocumentationSource, sourceComponents } from '../../metadata/audit.mjs';
import { comparePropertyDocumentation } from '../../metadata/property-docs.mjs';
const root = fileURLToPath(new URL('../../../', import.meta.url));
function fixture(members) {
  return inspectDocumentationSource('demo.tsx', `@Component({tag:'eui-demo'}) class Demo {\n${members}\n}`);
}
function one(declaration, comment='/** Descriptive prose. */') {
  return fixture(`${comment}\n@Prop() ${declaration}`)[0].members.Prop[0].documentation;
}
test('documentation preserves declared aliases separately from normalized manifest types', () => {
  assert.deepEqual(one('size: ComponentSize = "md";'), {
    description:'Descriptive prose.', declaredType:'ComponentSize', defaultKind:'literal', deprecated:false,
  });
  assert.equal(one('value?: unknown;').defaultKind,'none');
  assert.equal(one('value = 1;').declaredType,null);
});
test('literal initializer classifier accepts nested static values without evaluating them', () => {
  for (const expression of ['false','0','-2','null','""','`text`','[]','{ x: [-1, true, null], y: "a" }']) {
    assert.equal(one(`value: unknown = ${expression};`).defaultKind,'literal',expression);
  }
});
test('nonliteral and dynamic initializers remain source expressions', () => {
  for (const expression of ['undefined','new Date()','CalendarViewEnum.year','fn()','[...items]','{ ...defaults }','{ [key]: 1 }','{ x: fn() }','`x${name}`']) {
    assert.equal(one(`value: unknown = ${expression};`).defaultKind,'expression',expression);
  }
});
test('deprecation remains distinct from descriptive prose', () => {
  assert.deepEqual(one('legacy?: string;', '/** @deprecated Use value. */'),{description:'',declaredType:'string',defaultKind:'none',deprecated:true});
  assert.deepEqual(one('legacy?: string;', '/** Legacy label.\n * @deprecated Use value.\n */'),{description:'Legacy label.',declaredType:'string',defaultKind:'none',deprecated:true});
});
test('property documentation parity detects missing, stale and incorrect additive metadata', () => {
  const source=fixture('/** Initial value. */\n@Prop() value: string = "seed";');
  const prop=source[0].members.Prop[0];
  const components={'eui-demo':{props:[{name:prop.name,documentation:prop.documentation}]}};
  assert.equal(comparePropertyDocumentation(source,components).passed,true);
  for(const patch of [{description:'old'},{declaredType:'number'},{defaultKind:'expression'},{deprecated:true}]) {
    const changed=structuredClone(components); Object.assign(changed['eui-demo'].props[0].documentation,patch);
    assert.deepEqual(comparePropertyDocumentation(source,changed).differences,['eui-demo.value']);
  }
  assert.equal(comparePropertyDocumentation(source,{}).passed,false);
});
test('matching undocumented properties still fail completeness', () => {
  const source=fixture('@Prop() value: string;');
  const prop=source[0].members.Prop[0];
  const result=comparePropertyDocumentation(source,{'eui-demo':{props:[{name:prop.name,documentation:prop.documentation}]}});
  assert.deepEqual(result.differences,[]);
  assert.deepEqual(result.missingDescriptions,['eui-demo.value']);
  assert.equal(result.passed,false);
});
test('actual source has complete documentation and preserves legacy deprecations', () => {
  const source=sourceComponents(root);
  const props=source.flatMap(c=>c.members.Prop);
  assert.equal(props.length,336);
  assert.ok(props.every(p=>p.documented && p.documentation.description && p.documentation.declaredType));
  assert.equal(source.find(c=>c.tag==='eui-paginator').members.Prop.find(p=>p.name==='defaultCurrentPage').documentation.deprecated,true);
  assert.equal(source.find(c=>c.tag==='eui-calendar').members.Prop.find(p=>p.name==='selectedDate').documentation.defaultKind,'expression');
});
