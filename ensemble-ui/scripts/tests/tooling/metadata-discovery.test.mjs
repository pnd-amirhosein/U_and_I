import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
import { root, evaluateSource } from '../helpers/component-source.mjs';
import { validateCatalog, readCatalog, compareDiscovery } from '../../metadata/catalog.mjs';
import { compareSlotDocumentation } from '../../metadata/slot-docs.mjs';
import { sourceComponents, auditDocumentation } from '../../metadata/audit.mjs';
import { verifyMetadata } from '../../metadata/verify.mjs';
import { buildExamples, renderExampleGuide, compareExampleReference } from '../../metadata/example-reference.mjs';
import { readTokenCatalog } from '../../metadata/token-reference.mjs';
import * as tokens from '../../validation/audit-tokens.mjs';

const require = createRequire(import.meta.url);
const entry = { title:'Demo', category:'actions', description:'Performs a demo action.', role:'primary', keywords:['demo'] };
const support = { ...entry, title:'Supporting Demo', role:'supporting', parentTag:'eui-demo' };
const tags = sourceComponents(root).map(c => c.tag);
const catalog = readCatalog(root, tags);
const temporary = async run => {
  const dir = mkdtempSync(join(tmpdir(), 'eui-discovery-'));
  try { return await run(dir); } finally { rmSync(dir, {recursive:true,force:true}); }
};
function put(dir, file, value) {
  const path = join(dir, file); mkdirSync(dirname(path), {recursive:true}); writeFileSync(path, value);
}
// Evaluate the actual TS pipeline with redirected filesystem paths, not a
// replacement discovery implementation. No Stencil or tsx runtime required.
function pipeline(sourceRoot, outputRoot = sourceRoot) {
  const paths = {componentsGlob:'src/components/**/*.tsx', rawProps:join(outputRoot,'props.raw.json'),
    normalizedProps:join(outputRoot,'props.normalized.json'), tokenSource:join(sourceRoot,'packages/core/theme/tokens.scss'),
    manifest:join(outputRoot,'dist/metadata/manifest.json'), publicTypes:join(outputRoot,'dist/metadata/index.d.ts'),
    publicTypesSource:join(root,'scripts/metadata/types/manifest.ts')};
  const mocks = {'../config':{ROOT:sourceRoot,PATHS:paths}, '../../_shared/logger.mjs':{log:{step(){},success(){},info(){},warn(){}}},
    '../../audit-tokens.mjs':tokens};
  const loaded = new Map();
  function load(file) {
    if (!loaded.has(file)) loaded.set(file, evaluateSource(file, id => {
      if (Object.hasOwn(mocks,id)) return mocks[id];
      if (id.startsWith('.') && id.endsWith('.mjs')) return require(resolve(dirname(file),id));
      if (id.startsWith('.')) return load(resolve(dirname(file),`${id}.ts`));
      return require(id);
    }));
    return loaded.get(file);
  }
  return {paths, step: name => load(join(root,`scripts/metadata/steps/${name}.ts`))};
}

test('catalog rejects omitted, extra and duplicate registration identities',()=>{
  assert.throws(()=>validateCatalog({},['eui-demo']),/missing/);
  assert.throws(()=>validateCatalog({'eui-demo':entry,'eui-peer':entry},['eui-demo']),/extra/);
  assert.throws(()=>validateCatalog({'eui-demo':entry},['eui-demo','eui-demo']),/duplicate/);
  assert.throws(()=>validateCatalog({},[]),/Empty/);
});
test('catalog rejects blank descriptions, unknown categories and malformed keyword lists',()=>{
  for(const patch of [{description:''},{title:' Demo '},{category:'unknown'},{role:'hidden'},{keywords:[]},{keywords:['demo','demo']},{keywords:['Demo']},{internal:true}]) {
    assert.throws(()=>validateCatalog({'eui-demo':{...entry,...patch}},['eui-demo']),/Invalid|Unknown/);
  }
});
test('supporting entries require a primary parent in the same category, not a cycle or hidden import',()=>{
  const entries = {'eui-demo':entry,'eui-peer':support};
  assert.equal(validateCatalog(entries,Object.keys(entries)),entries);
  for(const patch of [{parentTag:'eui-peer'},{parentTag:'eui-absent'},{category:'forms'}]) {
    assert.throws(()=>validateCatalog({...entries,'eui-peer':{...support,...patch}},Object.keys(entries)),/parent/);
  }
  assert.throws(()=>validateCatalog({'eui-demo':{...entry,parentTag:'eui-demo'}},['eui-demo']),/Primary/);
});
test('actual catalog covers every registration and identifies nine Calendar supporting components',()=>{
  const supporting=Object.entries(catalog).filter(([,c])=>c.role==='supporting');
  assert.equal(tags.length,39); assert.equal(supporting.length,9);
  assert.ok(supporting.every(([tag,c])=>c.parentTag==='eui-calendar' && sourceComponents(root).find(s=>s.tag===tag).sourceFile.includes('/eui-calendar-body/')));
  assert.equal(catalog['eui-radio'].role,'primary');
  assert.equal(Object.values(catalog).filter(c=>c.role==='primary').length,30);
});
test('recursive discovery includes deeper files, excludes non-TSX and ignores undecorated helper classes',async()=>temporary(async dir=>{
  put(dir,'src/components/a/a.tsx',`@Component({tag:'eui-a'}) class A { @Prop() value: string = 'seed'; }`);
  put(dir,'src/components/b/deep/nested/b.tsx',`@Component({tag:'eui-b'}) class B { @Prop() value?: number; }`);
  put(dir,'src/components/b/helper.tsx','class Helper {}');
  put(dir,'src/components/b/ignored.ts',`@Component({tag:'eui-ignored'}) class Ignored {}`);
  put(dir,'packages/core/utils/helpers/types.ts','export type Size = "sm" | "lg";');
  const p=pipeline(dir);
  assert.deepEqual(await p.step('extract-props').discoverComponentFiles(),['src/components/a/a.tsx','src/components/b/deep/nested/b.tsx','src/components/b/helper.tsx']);
  await p.step('extract-props').extractProps();
  assert.deepEqual(JSON.parse(readFileSync(p.paths.rawProps,'utf8')).map(c=>c.tag),['eui-a','eui-b']);
}));
test('recursive extractor fails explicitly for duplicate tags, nonliteral tags and parse errors',async()=>temporary(async dir=>{
  put(dir,'packages/core/utils/helpers/types.ts','');
  const p=pipeline(dir), extract=p.step('extract-props').extractProps;
  put(dir,'src/components/a.tsx',`@Component({tag:'eui-a'}) class A {}`);
  put(dir,'src/components/b/b.tsx',`@Component({tag:'eui-a'}) class B {}`);
  await assert.rejects(extract,/Duplicate/);
  put(dir,'src/components/b/b.tsx',`@Component({tag:tagName}) class B {}`);
  await assert.rejects(extract,/literal/);
  put(dir,'src/components/b/b.tsx',`@Component({tag:'eui-b'}) class B { @Prop() value: }`);
  await assert.rejects(extract,/Cannot parse/);
}));
test('discovery comparison rejects missing, extra and stale published discovery records',()=>{
  const expected={'eui-demo':entry};
  assert.equal(compareDiscovery(expected,{'eui-demo':{discovery:entry}}).passed,true);
  assert.deepEqual(compareDiscovery(expected,{'eui-peer':{discovery:entry}}).missing,['eui-demo']);
  assert.deepEqual(compareDiscovery(expected,{'eui-demo':{discovery:{...entry,title:'Old'}}}).differences,['eui-demo']);
  assert.equal(compareDiscovery(expected,{'eui-demo':{}}).passed,false);
});
test('actual complete generation is deterministic and preserves property shape and literal unions',async()=>temporary(async dir=>{
  const p=pipeline(root,dir);
  const run=async()=>{await p.step('extract-props').extractProps();await p.step('normalize-props').normalizeProps();await p.step('extract-tokens').extractTokens();await p.step('build-manifest').buildManifest();return readFileSync(p.paths.manifest,'utf8');};
  const first=await run();assert.equal(await run(),first);
  const m=JSON.parse(first);
  assert.equal(m.schemaVersion,1);assert.deepEqual(Object.keys(m.components),tags);
  assert.equal(Object.values(m.components).reduce((n,c)=>n+c.props.length,0),336);
  assert.deepEqual(m.components['eui-button'].props.find(p=>p.name==='size').type,{normalized:'union',raw:"'sm' | 'md' | 'lg'"});
  assert.ok(Object.values(m.components).every(c=>Array.isArray(c.tokens)&&c.props.every(p=>!Object.hasOwn(p,'decoratorArgs'))));
  assert.equal(compareDiscovery(catalog,m.components).passed,true);
  assert.equal(compareSlotDocumentation(sourceComponents(root),m.components).passed,true);
  assert.equal(compareExampleReference(root,catalog,sourceComponents(root),m).passed,true);
}));
test('package metadata verifier and advisory audit detect stale or missing discovery and property drift',async()=>temporary(async dir=>{
  // Copy only the small source fixture required by the verifier, not the repository.
  const source=`@Component({tag:'eui-demo'}) class Demo {
  /** Initial demo value. */
  @Prop() value: string = 'seed'; }`;
  put(dir,'src/components/demo/demo.tsx',source);
  put(dir,'scripts/metadata/catalog.json',JSON.stringify({'eui-demo':entry}));
  put(dir,'scripts/metadata/config.ts',`export const PATHS={componentsGlob:'src/components/**/*.tsx'}`);
  put(dir,'package.json','{"version":"0.0.90"}');
  put(dir,'packages/core/theme/tokens.scss',':root { --color-demo-100: red; }');
  put(dir,'packages/core/tokens/semantic.json','{}');
  put(dir,'packages/core/tokens/component.json','{}');
  put(dir,'scripts/metadata/types/manifest.ts','export interface Example {}');
  put(dir,'dist/metadata/index.d.ts','export interface Example {}');
  const manifest={schemaVersion:1,tokenCatalog:readTokenCatalog(dir),components:{'eui-demo':{sourceFile:'src/components/demo/demo.tsx',discovery:entry,props:[{name:'value',defaultValue:"'seed'",optional:false,documentation:{description:'Initial demo value.',declaredType:'string',defaultKind:'literal',deprecated:false}}],tokens:[],events:[],methods:[],slots:[],styleContract:{styles:[],unregistered:[]}}}};
  const recipes={'eui-demo':{title:'Demo',notes:'Set the initial value.',node:{tag:'eui-demo',props:{value:'"seed"'}}}};
  put(dir,'scripts/metadata/examples.json',JSON.stringify(recipes));
  put(dir,'scripts/metadata/example-guide-intro.md','# Demo');
  const examples=buildExamples(recipes,{'eui-demo':entry});
  manifest.components['eui-demo'].examples=examples['eui-demo'];
  put(dir,'docs/FRAMEWORK-USAGE-REFERENCE.md',renderExampleGuide(examples,'# Demo'));
  put(dir,'dist/metadata/manifest.json',JSON.stringify(manifest));
  assert.equal(verifyMetadata(dir).components,1);
  assert.equal(auditDocumentation(dir).discovery.manifest.passed,true);
  assert.throws(()=>verifyMetadata(dir,{...manifest,components:{}}),/discovery parity/);
  const changed=structuredClone(manifest);changed.components['eui-demo'].props=[];
  assert.throws(()=>verifyMetadata(dir,changed),/property parity/);
  const staleSlot=structuredClone(manifest); delete staleSlot.components['eui-demo'].slots;
  assert.throws(()=>verifyMetadata(dir,staleSlot),/slot parity/);
  put(dir,'dist/metadata/index.d.ts','stale');assert.throws(()=>verifyMetadata(dir),/Stale metadata type contract/);
  delete changed.components['eui-demo'].discovery;put(dir,'dist/metadata/manifest.json',JSON.stringify(changed));
  assert.equal(auditDocumentation(dir).discovery.manifest.passed,false);
}));
