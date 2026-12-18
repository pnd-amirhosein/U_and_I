import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { relocateDeclarations, normalizeModuleText, finalizeCore, finalizeWrapper, finalizeAngular, verifyPackageLayout } from '../../_shared/package-layout.mjs';
const types='packages/core/utils/helpers/types.d.ts', enums='packages/core/utils/helpers/enums.d.ts';
function fixture(t) {
    const root=mkdtempSync(join(tmpdir(),'eui-layout-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
    const put=(path,text='')=>{const file=join(root,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,text);return file;};
    const get=path=>readFileSync(join(root,path),'utf8');
    const exists=path=>existsSync(join(root,path));
    const core=()=>{put('dist/'+types,'export type Value = string;');put('dist/'+enums,'export enum Mode {}');put('dist/types/index.d.ts','export {};');put('dist/types/components.d.ts','export {};');put('dist/components/eui-input.d.ts','import type {} from "../types/components";');put('dist/components/eui-input.js','export const value = 42;');put('dist/esm/index.js','export {};');put('dist/ensemble-ui/index.js','export {};');put('loader/index.js','export * from "../dist/esm/index.js";');put('loader/index.cjs.js','module.exports = {};');};
    const apf=()=>{for(const file of ['dist-angular/index.d.ts','dist-angular/forms/index.d.ts','dist-angular/fesm2022/angular.mjs','dist-angular/fesm2022/angular-forms.mjs'])put(file,'');};
    return {root,put,get,exists,core,apf};
}
test('relocates external declarations from arbitrary machine path, preserves bytes and removes only temporary trees',t=>{
    const f=fixture(t), prefix='dist/types/drive/space dir/ensemble-ui/.stencil/';
    f.put(prefix+types,'export type Value = string;');f.put(prefix+enums,'export enum Mode {}');f.put(prefix+'stencil.config.d.ts','compiler config');f.put('dist/types/keep.d.ts','export {};');
    assert.deepEqual(relocateDeclarations(f.root),{relocated:2,removedTrees:1});
    assert.equal(f.get('dist/'+types),'export type Value = string;');assert.equal(f.exists(prefix+types),false);assert.equal(f.exists('dist/types/keep.d.ts'),true);
    assert.deepEqual(relocateDeclarations(f.root),{relocated:0,removedTrees:0});
});
test('does not overwrite conflicting canonical declarations or remove an unfamiliar generated file',t=>{
    const f=fixture(t);f.core();const path='dist/types/work/.stencil/'+types;f.put(path,'different');
    assert.throws(()=>relocateDeclarations(f.root),/Conflicting generated declaration/);assert.equal(f.exists(path),true);assert.equal(f.get('dist/'+types),'export type Value = string;');
    f.put(path,f.get('dist/'+types));f.put('dist/types/work/.stencil/unknown.js','unexpected');
    assert.throws(()=>relocateDeclarations(f.root),/Unrecognized Stencil declaration output/);assert.equal(f.exists(path),true);
});
test('refuses to delete a temporary tree still referenced by a retained declaration',t=>{
    const f=fixture(t);f.core();f.put('dist/types/temp/.stencil/'+types,f.get('dist/'+types));f.put('dist/types/keep.d.ts',`export type { Value } from './temp/.stencil/${types.slice(0,-5)}';`);
    assert.throws(()=>relocateDeclarations(f.root),/still references temporary output/);assert.equal(f.exists('dist/types/temp/.stencil/'+types),true);
});
test('core format finalization retains legacy loader bytes and CJS file, explicitly types ESM declarations',t=>{
    const f=fixture(t);f.core();const original=f.get('loader/index.js'), cjs=f.get('loader/index.cjs.js');f.put('dist/components/index.d.ts','export * from "../types";');
    finalizeCore(f.root);
    assert.equal(f.get('loader/index.mjs'),original);assert.equal(f.get('loader/index.js'),original);assert.equal(f.get('loader/index.cjs.js'),cjs);
    assert.equal(f.get('dist/components/eui-input.d.ts'),'import type {} from "../types/components.js";');assert.equal(f.get('dist/components/index.d.ts'),'export * from "../types/index.js";');
    for(const dir of ['dist/components','dist/esm','dist/ensemble-ui'])assert.equal(JSON.parse(f.get(dir+'/package.json')).type,'module');
    assert.equal(finalizeCore(f.root).normalized,0);
});
test('rewrites only known generated self imports, including import types; preserves comments and client directive',t=>{
    const f=fixture(t);f.core();const path=f.put('dist-react/input.js','');
    const text=`'use client';\n// @ilecy/ensemble-ui/components/eui-input.js\nimport { value } from '@ilecy/ensemble-ui/dist/components/eui-input.js';\nconst literal = '@ilecy/ensemble-ui/dist/components/eui-input.js';`;
    assert.equal(normalizeModuleText(f.root,path,text,{wrapper:true}),text.replace("from '@ilecy/ensemble-ui/dist/components/eui-input.js'",'from "../dist/components/eui-input.js"'));
    const dts=f.put('dist-react/input.d.ts','');assert.equal(normalizeModuleText(f.root,dts,'export type Value = import("@ilecy/ensemble-ui").Components;',{wrapper:true}),'export type Value = import("../dist/types/index.js").Components;');
    assert.throws(()=>normalizeModuleText(f.root,path,'import "@ilecy/ensemble-ui/not-public";',{wrapper:true}),/Unsupported generated self import/);
    assert.throws(()=>normalizeModuleText(f.root,path,'import "@ilecy/ensemble-ui/components/eui-missing.js";',{wrapper:true}),/Missing generated module target/);
});
test('wrapper finalization resolves actual relative modules in a DOM-free Node process',t=>{
    const f=fixture(t);f.core();finalizeCore(f.root);
    for(const framework of ['react','vue']) {
        f.put(`dist-${framework}/components.js`,'export {value} from "@ilecy/ensemble-ui/components/eui-input.js";');f.put(`dist-${framework}/components.d.ts`,'export type {Components} from "@ilecy/ensemble-ui/components";');
        assert.equal(finalizeWrapper(f.root,framework).normalized,2);assert.equal(finalizeWrapper(f.root,framework).normalized,0);
        const result=spawnSync(process.execPath,['--input-type=module','-e',`import {value} from './dist-${framework}/components.js'; if(value!==42)process.exitCode=2;`],{cwd:f.root,encoding:'utf8'});
        assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
    }
});
test('private APF scope reproduces package self-resolution failure; finalization repairs it without changing bundle',t=>{
    const f=fixture(t);f.core();finalizeCore(f.root);f.apf();
    f.put('package.json',JSON.stringify({name:'@ilecy/ensemble-ui',exports:{'./components/*':'./dist/components/*','./angular':'./dist-angular/fesm2022/angular.mjs'}}));
    const bundle='export { value } from "@ilecy/ensemble-ui/components/eui-input.js";';f.put('dist-angular/fesm2022/angular.mjs',bundle);f.put('dist-angular/package.json',JSON.stringify({name:'@ensemble-ui/angular-build',exports:{'.':'./fesm2022/angular.mjs'}}));
    f.put('dist-angular/forms/package.json','{"module":"../fesm2022/angular-forms.mjs"}');
    const run=()=>spawnSync(process.execPath,['--input-type=module','-e','import {value} from "@ilecy/ensemble-ui/angular"; if(value!==42)process.exitCode=2;'],{cwd:f.root,encoding:'utf8'});
    assert.match(run().stderr,/ERR_MODULE_NOT_FOUND/);assert.deepEqual(finalizeAngular(f.root),{removedManifests:2});assert.equal(f.get('dist-angular/fesm2022/angular.mjs'),bundle);const result=run();assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
    assert.deepEqual(finalizeAngular(f.root),{removedManifests:0});
});
test('APF finalization refuses incomplete outputs or unrelated manifests',t=>{
    const f=fixture(t);f.put('dist-angular/package.json','{"name":"unrelated"}');assert.throws(()=>finalizeAngular(f.root),/Missing APF output/);f.apf();assert.throws(()=>finalizeAngular(f.root),/Unexpected APF manifest/);assert.equal(f.exists('dist-angular/package.json'),true);
});
test('layout verification protects packed module scopes, relocated public types and loader entries',t=>{
    const f=fixture(t);f.core();finalizeCore(f.root);f.put('dist/theme/package.json','{"type":"module"}');for(const framework of ['react','vue']){f.put(`dist-${framework}/components.js`,'export {};');finalizeWrapper(f.root,framework);}
    assert.deepEqual(verifyPackageLayout(f.root),{moduleScopes:6,canonicalTypes:2});
    const packed=new Set(['dist/components/package.json','dist/esm/package.json','dist/ensemble-ui/package.json','dist-react/package.json','dist-vue/package.json','dist/theme/package.json','dist/'+types,'dist/'+enums,'loader/index.mjs','loader/index.js','loader/index.cjs.js']);
    verifyPackageLayout(f.root,packed);packed.delete('dist-react/package.json');assert.throws(()=>verifyPackageLayout(f.root,packed),/Missing packed layout file/);
    packed.add('dist-react/package.json');packed.add('dist/types/secret/.stencil/config.d.ts');assert.throws(()=>verifyPackageLayout(f.root,packed),/Private build output packed/);
    f.put('loader/index.mjs','changed');assert.throws(()=>verifyPackageLayout(f.root),/ESM loader differs/);
});

// React light-DOM hosts must not be upgraded before the framework's commit.
import { finalizeReactHydration } from '../../_shared/react-hydration.mjs';
import { pathToFileURL } from 'node:url';

const generatedWrapper = tag => `'use client';\nimport { createComponent } from '@stencil/react-output-target/runtime';\nexport const Wrapper = createComponent({ tagName: '${tag}', defineCustomElement: defineElement });\n`;
function reactHydrationFixture(t) {
    const f = fixture(t);
    f.put('dist-react/components.js', 'export { A } from "./eui-input.js";\nexport { B } from "./eui-button.js";');
    for (const tag of ['eui-input','eui-button']) f.put(`dist-react/${tag}.js`, generatedWrapper(tag));
    f.put('dist-react/eui-input.d.ts', 'export declare const A: unknown;');
    return f;
}
test('React hydration finalization redirects every barrel wrapper without changing declarations', t => {
    const f = reactHydrationFixture(t);
    assert.deepEqual(finalizeReactHydration(f.root), { wrappers: 2, changed: 2 });
    for (const tag of ['eui-input','eui-button']) assert.equal(f.get(`dist-react/${tag}.js`), generatedWrapper(tag).replace('@stencil/react-output-target/runtime','./hydration-runtime.js'));
    assert.equal(f.get('dist-react/eui-input.d.ts'), 'export declare const A: unknown;');
    assert.match(f.get('dist-react/hydration-runtime.js'), /^'use client';/);
    assert.deepEqual(finalizeReactHydration(f.root), { wrappers: 2, changed: 0 });
});
test('React hydration finalization refuses incomplete or unfamiliar wrapper shapes before rewriting', t => {
    const f = reactHydrationFixture(t);
    f.put('dist-react/eui-button.js', 'export const B = 1;');
    assert.throws(() => finalizeReactHydration(f.root), /Unexpected React wrapper import/);
    assert.equal(f.get('dist-react/eui-input.js'), generatedWrapper('eui-input'));
    assert.equal(f.exists('dist-react/hydration-runtime.js'), false);
    f.put('dist-react/eui-button.js', generatedWrapper('eui-button'));
    f.put('dist-react/eui-extra.js', generatedWrapper('eui-extra'));
    assert.throws(() => finalizeReactHydration(f.root), /inventory mismatch/);
});
test('React hydration runtime defers eager factory registration until the committed non-null ref', async t => {
    const f = reactHydrationFixture(t);
    finalizeReactHydration(f.root);
    f.put('dist-react/package.json', '{"type":"module"}');
    f.put('node_modules/@stencil/react-output-target/package.json', '{"type":"module","exports":{"./runtime":"./runtime.js"}}');
    f.put('node_modules/@stencil/react-output-target/runtime.js', `export function createComponent(options) { options.defineCustomElement(); return {displayName: 'Upstream', options}; }`);
    const {createComponent} = await import(pathToFileURL(join(f.root,'dist-react/hydration-runtime.js')).href);
    const calls = [];
    const React = { forwardRef: render => render, useCallback: fn => fn, createElement: (type, props) => ({type, props}) };
    const events = {onValueChange:'valueChange'}, elementClass = class {};
    const Wrapped = createComponent({react:React,tagName:'eui-input',elementClass,events,defineCustomElement:()=>calls.push('register')});
    assert.equal(Wrapped.displayName,'Upstream');
    assert.deepEqual(calls,[]);
    const changed = () => {};
    const node = {};
    const render = Wrapped({value:'seed',onValueChange:changed,className:'sample'}, value => calls.push(value));
    assert.deepEqual(calls,[]); // render/SSR has not committed a ref
    assert.equal(render.type.options.elementClass,elementClass);
    assert.equal(render.type.options.events,events);
    assert.equal(render.props.value,'seed');
    assert.equal(render.props.onValueChange,changed);
    assert.equal(render.props.className,'sample');
    render.props.ref(node); assert.deepEqual(calls,['register',node]);
    render.props.ref(null); assert.deepEqual(calls,['register',node,null]);
    render.props.ref(node); assert.deepEqual(calls,['register',node,null,'register',node]);
    const objectRef = {current:null};
    const next = Wrapped({},objectRef);
    next.props.ref(node); assert.equal(objectRef.current,node);
    next.props.ref(null); assert.equal(objectRef.current,null);
    assert.throws(()=>createComponent({tagName:'eui-input',react:React}),/Missing registration callback/);
});

// Vue hydration must match the server host before Stencil adds its own class.
import { finalizeVueHydration } from '../../_shared/vue-hydration.mjs';
const vueGenerated = `import { defineContainer } from '@stencil/vue-output-target/runtime';
import { defineCustomElement as defineInput } from "../dist/components/eui-input.js";
import { defineCustomElement as defineButton } from "../dist/components/eui-button.js";
export const EuiInput = defineContainer('eui-input', defineInput, ['value']);
export const EuiButton = defineContainer('eui-button', defineButton, []);`;
function vueHydrationFixture(t) {
    const f = fixture(t);
    f.put('dist-vue/components.js', vueGenerated);
    f.put('dist-vue/components.d.ts', 'export declare const EuiInput: unknown;');
    return f;
}
test('Vue hydration finalization redirects the complete barrel and preserves declarations', t=>{
    const f=vueHydrationFixture(t);
    assert.deepEqual(finalizeVueHydration(f.root), {wrappers:2,changed:2});
    assert.equal(f.get('dist-vue/components.js'),vueGenerated.replace('@stencil/vue-output-target/runtime','./hydration-runtime.js'));
    assert.equal(f.get('dist-vue/components.d.ts'),'export declare const EuiInput: unknown;');
    assert.deepEqual(finalizeVueHydration(f.root), {wrappers:2,changed:0});
});
test('Vue hydration finalization rejects missing wrappers and unrecognized factory imports before writing', t=>{
    const f=vueHydrationFixture(t);
    f.put('dist-vue/components.js',vueGenerated.replace("defineContainer('eui-button', defineButton, [])",'null'));
    assert.throws(()=>finalizeVueHydration(f.root),/inventory mismatch/);
    assert.equal(f.exists('dist-vue/hydration-runtime.js'),false);
    f.put('dist-vue/components.js',vueGenerated.replace('@stencil/vue-output-target/runtime','other'));
    assert.throws(()=>finalizeVueHydration(f.root),/Unexpected Vue wrapper runtime import/);
    assert.equal(f.exists('dist-vue/hydration-runtime.js'),false);
});
test('Vue hydration runtime preserves original factory options and replays typed props only on mounted host', async t=>{
    const f=vueHydrationFixture(t); finalizeVueHydration(f.root);
    f.put('dist-vue/package.json','{"type":"module"}');
    f.put('node_modules/vue/package.json','{"type":"module","exports":"./index.js"}');
    f.put('node_modules/vue/index.js',`export const hooks=[]; export let instance; export const setInstance=x=>instance=x; export const getCurrentInstance=()=>instance; export const onMounted=fn=>hooks.push(fn);`);
    f.put('node_modules/@stencil/vue-output-target/package.json','{"type":"module","exports":{"./runtime":"./runtime.js"}}');
    f.put('node_modules/@stencil/vue-output-target/runtime.js',`export function defineContainer(tag,register,props,events,...rest){register();return {tag,props,events,rest,setup(values,ctx){return ()=>({type:tag,props:values,children:ctx.slots});}};}`);
    const {defineContainer}=await import(pathToFileURL(join(f.root,'dist-vue/hydration-runtime.js')).href);
    const vue=await import(pathToFileURL(join(f.root,'node_modules/vue/index.js')).href);
    const saved=globalThis.customElements;
    t.after(()=>{if(saved===undefined)delete globalThis.customElements;else globalThis.customElements=saved;});
    const calls=[];let registered=false;
    const host={localName:'eui-input',value:'',valueMode:'',disabled:true,options:null,amount:9,change:'unchanged'};
    const names=['value','valueMode','disabled','options','amount','change','unknown'];
    const events=['change'];
    const wrapped=defineContainer('eui-input',()=>{calls.push('register');registered=true;},names,events,'value','change','detail');
    assert.deepEqual(calls,[]); assert.equal(wrapped.props,names);assert.equal(wrapped.events,events);assert.deepEqual(wrapped.rest,['value','change','detail']);
    vue.setInstance({vnode:{el:null},proxy:{$el:host}});
    const items=[{id:1}], values={value:'seed',valueMode:'controlled',disabled:false,options:items,amount:0,change:()=>{},unknown:123};
    const slots={default:()=>[]};
    const server=wrapped.setup(values,{slots});assert.equal(server().props,values);assert.deepEqual(calls,[]);
    vue.hooks.length=0; // SSR never executes mounted hooks.
    globalThis.customElements={get:()=>registered?class{}:undefined};
    // Hydration already has a server host; definition must wait until mount.
    vue.setInstance({vnode:{el:host},proxy:{$el:host}});
    const render=wrapped.setup(values,{slots});assert.equal(render().children,slots);assert.deepEqual(calls,[]);
    vue.hooks[0]();assert.deepEqual(calls,['register']);assert.equal(host.value,'seed');assert.equal(host.valueMode,'controlled');assert.equal(host.disabled,false);assert.equal(host.options,items);assert.equal(host.amount,0);assert.equal(host.change,'unchanged');assert.equal('unknown' in host,false);
    values.value='next';assert.equal(render().props.value,'next');assert.deepEqual(calls,['register']);
    // A client-only vnode has no existing element. Definition must happen in setup,
    // before Vue creates its host, so form-associated elements can initialize normally.
    calls.length=0; registered=false; vue.hooks.length=0;
    vue.setInstance({vnode:{el:null},proxy:{$el:host}});
    const client=wrapped.setup(values,{slots});
    assert.deepEqual(calls,['register']);assert.equal(registered,true);
    assert.equal(client().props,values);
    host.value='native-client-write';vue.hooks[0]();
    assert.equal(host.value,'native-client-write');
    assert.throws(()=>defineContainer('eui-input',undefined),/Missing registration callback/);
});
