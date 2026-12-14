import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerNative} from '../../framework/native-fixture.mjs';
const tags=['eui-input','eui-button'];
function fixture(){
    const registered=new Map(),calls=[];
    return {registered,calls,registry:{get:tag=>registered.get(tag)},load:async path=>{
        calls.push(path);
        if(path==='/loader/index.js')return {defineCustomElements(win){assert.equal(win,'window');for(const tag of tags)registered.set(tag,{});}};
        const tag=path.split('/').at(-1).replace('.js','');
        return {defineCustomElement(){calls.push(tag);if(!registered.has(tag))registered.set(tag,{});}};
    }};
}
test('native diagnostic uses the loader and checks every expected registration',async()=>{
    const f=fixture();assert.equal(await registerNative('lazy',tags,f.registry,f.load,'window'),2);
    assert.deepEqual(f.calls,['/loader/index.js']);assert.equal(f.registered.size,2);
});
test('individual registration uses published module paths and verifies stable repeated definitions',async()=>{
    const f=fixture();assert.equal(await registerNative('individual',tags,f.registry,f.load),2);
    assert.deepEqual(f.calls,['/dist/components/eui-input.js','eui-input','eui-input','/dist/components/eui-button.js','eui-button','eui-button']);
});
test('registration does not silently accept missing tags or missing exports',async()=>{
    const registry={get:()=>undefined};
    await assert.rejects(registerNative('lazy',tags,registry,async()=>({defineCustomElements(){}})),/Missing registered tags: eui-input, eui-button/);
    await assert.rejects(registerNative('lazy',tags,registry,async()=>({})),/Missing loader registration export/);
    await assert.rejects(registerNative('individual',tags,registry,async()=>({})),/eui-input: missing defineCustomElement/);
    await assert.rejects(registerNative('individual',tags,registry,async()=>({defineCustomElement(){}})),/eui-input: not registered/);
});
test('registration detects replacement constructors and rejects dirty pages',async()=>{
    const f=fixture();await assert.rejects(registerNative('individual',tags,f.registry,async()=>({defineCustomElement(){f.registered.set(tags[0],{});}})),/registration identity changed/);
    await assert.rejects(registerNative('lazy',tags,f.registry,f.load),/fresh document/);
});
test('registration rejects malformed or duplicated component inventories and unknown modes',async()=>{
    const f=fixture();
    for(const invalid of [[],['eui-input','eui-input'],['../input'],['div']])await assert.rejects(registerNative('lazy',invalid,f.registry,f.load),/Invalid component tag inventory/);
    await assert.rejects(registerNative('mixed',tags,f.registry,f.load),/Unknown registration mode/);
    assert.deepEqual(f.calls,[]);
});
