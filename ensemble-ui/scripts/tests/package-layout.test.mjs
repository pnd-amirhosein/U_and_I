import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { relocateDeclarations, normalizeModuleText, finalizeCore, finalizeWrapper, finalizeAngular, verifyPackageLayout } from '../_shared/package-layout.mjs';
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
    const text=`'use client';\n// ensemble-ui/components/eui-input.js\nimport { value } from 'ensemble-ui/dist/components/eui-input.js';\nconst literal = 'ensemble-ui/dist/components/eui-input.js';`;
    assert.equal(normalizeModuleText(f.root,path,text,{wrapper:true}),text.replace("from 'ensemble-ui/dist/components/eui-input.js'",'from "../dist/components/eui-input.js"'));
    const dts=f.put('dist-react/input.d.ts','');assert.equal(normalizeModuleText(f.root,dts,'export type Value = import("ensemble-ui").Components;',{wrapper:true}),'export type Value = import("../dist/types/index.js").Components;');
    assert.throws(()=>normalizeModuleText(f.root,path,'import "ensemble-ui/not-public";',{wrapper:true}),/Unsupported generated self import/);
    assert.throws(()=>normalizeModuleText(f.root,path,'import "ensemble-ui/components/eui-missing.js";',{wrapper:true}),/Missing generated module target/);
});
test('wrapper finalization resolves actual relative modules in a DOM-free Node process',t=>{
    const f=fixture(t);f.core();finalizeCore(f.root);
    for(const framework of ['react','vue']) {
        f.put(`dist-${framework}/components.js`,'export {value} from "ensemble-ui/components/eui-input.js";');f.put(`dist-${framework}/components.d.ts`,'export type {Components} from "ensemble-ui/components";');
        assert.equal(finalizeWrapper(f.root,framework).normalized,2);assert.equal(finalizeWrapper(f.root,framework).normalized,0);
        const result=spawnSync(process.execPath,['--input-type=module','-e',`import {value} from './dist-${framework}/components.js'; if(value!==42)process.exitCode=2;`],{cwd:f.root,encoding:'utf8'});
        assert.equal(result.status,0,result.stderr);assert.equal(result.stderr,'');
    }
});
test('private APF scope reproduces package self-resolution failure; finalization repairs it without changing bundle',t=>{
    const f=fixture(t);f.core();finalizeCore(f.root);f.apf();
    f.put('package.json',JSON.stringify({name:'ensemble-ui',exports:{'./components/*':'./dist/components/*','./angular':'./dist-angular/fesm2022/angular.mjs'}}));
    const bundle='export { value } from "ensemble-ui/components/eui-input.js";';f.put('dist-angular/fesm2022/angular.mjs',bundle);f.put('dist-angular/package.json',JSON.stringify({name:'@ensemble-ui/angular-build',exports:{'.':'./fesm2022/angular.mjs'}}));
    f.put('dist-angular/forms/package.json','{"module":"../fesm2022/angular-forms.mjs"}');
    const run=()=>spawnSync(process.execPath,['--input-type=module','-e','import {value} from "ensemble-ui/angular"; if(value!==42)process.exitCode=2;'],{cwd:f.root,encoding:'utf8'});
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
