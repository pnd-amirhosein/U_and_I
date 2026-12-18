import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateSource, root } from '../helpers/component-source.mjs';

const types = ['micro','mini','outline','solid'];
const src = (file, require = id => { throw new Error(id); }) => evaluateSource(join(root,file), require);
const generated = file => src(`packages/icons/generated/${file}.ts`);
const essential = generated('essential').essentialIcons;
const manifest = generated('manifest').deferredNames;
const registries = Object.fromEntries(types.map(type => [type,generated(type)]));
const deferred = () => { let resolve,reject; const promise = new Promise((a,b)=>{resolve=a;reject=b;}); return {promise,resolve,reject}; };
const flush = async () => { for(let i=0;i<12;i++)await Promise.resolve(); };
function lookupFixture(onLoad = type => registries[type]) {
  const calls=[];
  const {lookupIcon}=src('packages/icons/lookup.ts',id=>{
    if(id==='./generated/essential')return {essentialIcons:essential};
    if(id==='./generated/manifest')return {deferredNames:manifest};
    const type=id.split('/').at(-1); calls.push(type);return onLoad(type);
  });return {lookupIcon,calls};
}
function iconFixture(lookupIcon) {
  const noop=()=>()=>{};
  const {EUIIcon}=src('src/components/icon/icon.tsx',id=>{
    if(id==='@stencil/core')return {Component:noop,Element:noop,Prop:noop,State:noop,Watch:noop,h:(tag,props,...children)=>({tag,props,children})};
    if(id==='../../../packages/icons/lookup')return {lookupIcon};
    if(id==='./iconPaint')return src('src/components/icon/iconPaint.ts');
    if(id.endsWith('/nativeAttributes'))return src('packages/core/utils/helpers/nativeAttributes.ts');
    if(id.endsWith('/parseStyle'))return src('packages/core/utils/helpers/parseStyle.ts');
    throw new Error(id);
  }); const c=new EUIIcon();c.hostEl={attributes:[],getAttribute:()=>null};return c;
}

test('all 1260 SVGs are serialized exactly once and the synchronous legacy aggregate preserves every key and value',()=>{
  const actual={...essential};
  for(const type of types) {
    const icons=registries[type].icons;
    assert.deepEqual(Object.keys(icons).map(k=>k.slice(type.length+1)),[...manifest[type]]);
    for(const [key,value] of Object.entries(icons)){assert.ok(!Object.hasOwn(actual,key));actual[key]=value;}
  }
  const expected={};for(const type of types)for(const file of readdirSync(join(root,'packages/icons',type)).filter(x=>x.endsWith('.svg')).sort())expected[`${type}/${file.slice(0,-4)}`]=readFileSync(join(root,'packages/icons',type,file),'utf8').replace(/\r?\n|\r/g,'');
  assert.equal(Object.keys(actual).length,1260);assert.deepEqual(actual,expected);
  const legacy=src('packages/icons/index.ts',id=>id.endsWith('/essential')?{essentialIcons:essential}:registries[id.split('/').at(-1)]).icons;
  assert.deepEqual(legacy,expected);assert.deepEqual(Object.keys(legacy),Object.keys(expected));
});
test('all library-owned icon names are synchronously available in every variant; unknown names do not import',()=>{
  const {lookupIcon,calls}=lookupFixture();
  for(const type of types)for(const name of ['arrow-left','arrow-right','calendar','check','check-circle','chevron-down','chevron-left','chevron-right','chevron-up','exclamation-circle','exclamation-triangle','eye','eye-slash','information-circle','minus','square-2-stack-outline','third-spinner','x-circle','x-mark'])assert.equal(lookupIcon(type,name),essential[`${type}/${name}`]);
  for(const name of ['','not-an-icon','__proto__','constructor','../micro/check'])assert.equal(lookupIcon('micro',name),'');
  assert.deepEqual(calls,[]);
});
test('lazy lookup loads one module for concurrent same-type requests and uses synchronous cache afterward',async()=>{
  const {lookupIcon,calls}=lookupFixture();const one=lookupIcon('micro','academic-cap'),two=lookupIcon('micro','archive-box');
  assert.ok(one instanceof Promise);assert.ok(two instanceof Promise);
  assert.equal(await one,registries.micro.icons['micro/academic-cap']);assert.equal(await two,registries.micro.icons['micro/archive-box']);
  assert.deepEqual(calls,['micro']);assert.equal(lookupIcon('micro','archive-box'),registries.micro.icons['micro/archive-box']);
  assert.equal(await lookupIcon('outline','academic-cap'),registries.outline.icons['outline/academic-cap']);assert.deepEqual(calls,['micro','outline']);
});
test('failed type load clears in-flight ownership and another request can retry',async()=>{
  let fail=true;const {lookupIcon,calls}=lookupFixture(type=>{if(fail)throw new Error('offline');return registries[type];});
  await assert.rejects(lookupIcon('solid','academic-cap'),/offline/);fail=false;
  assert.equal(await lookupIcon('solid','academic-cap'),registries.solid.icons['solid/academic-cap']);assert.deepEqual(calls,['solid','solid']);
});
test('initial lazy icon waits for artwork, and pending render never displays missing text or previous artwork',async()=>{
  const pending=deferred();const c=iconFixture(()=>pending.promise);c.name='academic-cap';const first=c.componentWillLoad();
  assert.equal(c.pending,true);assert.equal(c.svg,'');assert.equal(c.render().props.innerHTML,'');assert.deepEqual(c.render().children,[]);
  pending.resolve('<svg fill="none"><path/></svg>');await first;assert.equal(c.pending,false);assert.match(c.svg,/currentColor/);
});
test('obsolete async results and failures cannot replace newer name/type, including synchronous essentials',async()=>{
  const a=deferred(),b=deferred();const c=iconFixture((type,name)=>name==='check'?'<svg id="check"/>':type==='micro'?a.promise:b.promise);
  c.name='academic-cap';const first=c.componentWillLoad();c.type='solid';c.nameOrTypeChanged();c.name='check';c.nameOrTypeChanged();
  assert.equal(c.svg,'<svg id="check"/>');assert.equal(c.pending,false);b.reject(new Error('old failure'));a.resolve('<svg id="obsolete"/>');await first;await flush();assert.equal(c.svg,'<svg id="check"/>');
});
test('disconnect invalidates pending writes and reconnect resolves the latest accepted props',async()=>{
  const a=deferred(),b=deferred();const c=iconFixture((_,name)=>name==='academic-cap'?a.promise:b.promise);
  c.connectedCallback();c.name='academic-cap';const first=c.componentWillLoad();c.disconnectedCallback();c.name='archive-box';c.nameOrTypeChanged();a.resolve('<svg id="old"/>');await first;assert.equal(c.svg,'');
  c.connectedCallback();b.resolve('<svg id="new"/>');await flush();assert.equal(c.svg,'<svg id="new"/>');assert.equal(c.pending,false);
});
test('load failure shows the existing missing fallback and a later valid change restores normal paint',async()=>{
  const a=deferred();const c=iconFixture((_,name)=>name==='check'?'<svg fill="none"/>':a.promise);c.name='academic-cap';const first=c.componentWillLoad();a.reject(new Error('network'));await first;assert.equal(c.pending,false);assert.deepEqual(c.render().children,['Icon not found']);c.name='check';c.nameOrTypeChanged();assert.match(c.svg,/currentColor/);
});

import { iconInventory, iconChunkGroups } from '../../performance/inventory.mjs';
test('performance inventory counts split registry entries and detects independent compiled markers',()=>{
  const report=iconInventory(root);assert.equal(report.registryEntries,1260);assert.equal(report.modules.find(x=>x.name==='essential').entries,76);assert.equal(report.eagerSource.raw<report.registry.raw/10,true);
  assert.deepEqual(iconChunkGroups('"micro/academic-cap" "micro/archive-box"'),['micro']);assert.deepEqual(iconChunkGroups('"mini/third-spinner" "micro/check-circle"'),['essential']);assert.deepEqual(iconChunkGroups('micro/academic-cap'),[]);
});
