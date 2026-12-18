import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { sourceComponents, inspectDocumentationSource } from '../../metadata/audit.mjs';
import { readCatalog } from '../../metadata/catalog.mjs';
import { buildTypeCatalog } from '../../metadata/type-reference.mjs';
import { buildDocumentationMetadata, compareDocumentationReference, renderDocumentationGuide, documentationGuidePath } from '../../metadata/documentation-reference.mjs';
import { renderRecipe } from '../../metadata/example-renderer.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const manifest=JSON.parse(readFileSync(join(root,'dist/metadata/manifest.json'),'utf8'));
const source=sourceComponents(root), catalog=readCatalog(root,source.map(c=>c.tag));
const types=manifest.typeCatalog;
const expected=()=>buildDocumentationMetadata(root,source,catalog,manifest);
const fixture=(files,run)=>{
  const dir=mkdtempSync(join(tmpdir(),'eui-type-catalog-'));
  try { for(const [name,text] of Object.entries(files)){const path=join(dir,name);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,text);}return run(dir); }
  finally {rmSync(dir,{recursive:true,force:true});}
};
const member=(type)=>`/** Sample component. */\n@Component({tag:'eui-demo'}) class Demo { /** Sample value. */\n@Prop() value: ${type}; }`;

test('all 39 source component descriptions agree with the discovery catalog and preserve slots',()=>{
  assert.equal(source.length,39);assert.ok(source.every(c=>c.documented&&c.description===catalog[c.tag].description));
  assert.equal(source.reduce((n,c)=>n+c.slotDocumentation.length,0),14);
});
test('every declared property type has a bounded descriptor, generated deterministically',()=>{
  assert.equal(source.flatMap(c=>c.members.Prop).length,336);
  assert.ok(source.every(c=>c.members.Prop.every(p=>Object.hasOwn(types,p.documentation.declaredType))));
  assert.deepEqual(JSON.parse(JSON.stringify(buildTypeCatalog(root,source))),types);
});
test('literal union aliases preserve literal values and enum members retain names and values',()=>{
  assert.deepEqual(types.ComponentSize,{kind:'union',types:['sm','md','lg'].map(value=>({kind:'literal',value}))});
  assert.deepEqual(types.CheckboxValue.types.map(t=>t.value),['null','false','partial','true']);
  assert.deepEqual(types.CalendarViewEnum.members,['year','month','week','day'].map(name=>({name,value:name})));
});
test('object fields retain optional, deprecated, recursive and native type distinctions',()=>{
  const fields=Object.fromEntries(types.TreeData.fields.map(f=>[f.name,f]));
  assert.deepEqual(fields.Children,{name:'Children',optional:true,type:{kind:'array',items:{kind:'reference',name:'TreeData'}}});
  assert.equal(fields.Action.type.kind,'function');
  assert.equal(types.TabData.fields.find(f=>f.name==='Title').deprecated,true);
  assert.deepEqual(types.CalendarEventType.fields.find(f=>f.name==='startDate').type,{kind:'native',name:'Date'});
  assert.deepEqual(types['Date | null'].types,[{kind:'native',name:'Date'},{kind:'null'}]);
});
test('native indexed types, unrestricted types and callbacks are explicitly opaque or source text',()=>{
  assert.deepEqual(types["HTMLInputElement['type']"],{kind:'native-indexed',object:'HTMLInputElement',index:'type'});
  assert.deepEqual(types.unknown,{kind:'unknown'});assert.deepEqual(types.any,{kind:'any'});
  assert.equal(types['(query: string) => Promise<any[]>'].kind,'function');
});
test('resolution follows renamed imports, array aliases and recursive references without executing source',()=>{
  const text=`import type { Item as Entry } from './types';\n${member('Entry[]')}`;
  fixture({'demo.tsx':text,'types.ts':'throw new Error("must not execute"); export interface Item { name: string; children?: Item[]; }'},dir=>{
    const result=buildTypeCatalog(dir,inspectDocumentationSource('demo.tsx',text));
    assert.deepEqual(result['Entry[]'],{kind:'array',items:{kind:'reference',name:'Item'}});
    assert.deepEqual(result.Item.fields[1].type.items,{kind:'reference',name:'Item'});
  });
});
test('unknown or unsupported project declarations fail explicitly',()=>{
  for(const [type,decl] of [['Missing',''],['T','type T = string & number;'],['T','interface T extends U { x: string }']]){
    const text=`${decl}\n${member(type)}`;
    fixture({'demo.tsx':text},dir=>assert.throws(()=>buildTypeCatalog(dir,inspectDocumentationSource('demo.tsx',text)),/Unresolved|Unsupported/));
  }
});
test('structured recipes round-trip to all 120 existing framework snippets',()=>{
  assert.equal(Object.keys(manifest.interactive).length,30);
  for(const [tag,row] of Object.entries(manifest.interactive)){
    assert.equal(catalog[tag].role,'primary');
    assert.equal(row.recipe.node.tag,tag);
    for(const example of manifest.components[tag].examples) assert.equal(renderRecipe(row.recipe,example.framework),example.code);
  }
});
test('curated editor hints are data-only and slot paths address actual authored text',()=>{
  const rows=Object.values(manifest.interactive);
  assert.equal(rows.reduce((n,r)=>n+r.controls.length,0),128);
  assert.equal(rows.reduce((n,r)=>n+r.slotTextPaths.length,0),11);
  for(const row of rows){
    assert.ok(row.controls.every(c=>!['nativeAttrs','styleValue','fetchSuggestions'].includes(c.name)));
    for(const target of row.slotTextPaths) assert.equal(typeof target.path.reduce((node,i)=>node.children[i],row.recipe.node).text,'string');
  }
  assert.deepEqual(manifest.interactive['eui-button'].controls.find(c=>c.name==='size').choices,['sm','md','lg']);
});
test('schema-1 additive fields and generated consumer guide agree with source',()=>{
  assert.equal(manifest.schemaVersion,1);assert.equal(manifest.packageVersion,JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version);
  assert.deepEqual(JSON.parse(JSON.stringify(expected().typeCatalog)),types);
  assert.equal(renderDocumentationGuide(manifest),readFileSync(join(root,documentationGuidePath),'utf8').replaceAll('\r\n','\n'));
  assert.equal(compareDocumentationReference(root,source,catalog,manifest).passed,true);
});
test('stale version, type definitions, editor hints and recipes each fail read-only verification',()=>{
  const edits=[['packageVersion',m=>{m.packageVersion='0.0.0';}],['typeCatalog',m=>{m.typeCatalog.ComponentSize.types.pop();}],['interactive',m=>{m.interactive['eui-button'].controls.pop();}],['interactive',m=>{m.interactive['eui-button'].recipe.node.text='Changed';}]];
  for(const [field,edit] of edits){const changed=structuredClone(manifest);edit(changed);const result=compareDocumentationReference(root,source,catalog,changed);assert.equal(result.passed,false);assert.ok(result.differences.includes(field));}
});
test('component description drift fails generation without overwriting source',()=>{
  const changed=structuredClone(source);changed[0].description='Outdated description.';
  assert.throws(()=>buildDocumentationMetadata(root,changed,catalog,manifest),/Component description parity/);
});
