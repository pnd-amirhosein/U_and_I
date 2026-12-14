import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { evaluateSource, root } from '../helpers/component-source.mjs';
const shared = evaluateSource(resolve(root, 'packages/framework-forms/shared/field.ts'), id => { throw Error(id); });
// Exercise the real composable with an explicit miniature Vue lifecycle stub.
// This does not substitute for the actual Vue template and browser diagnostic.
function fixture(inScope = true) {
    const connections = [], disposals = [], watchers = [], focus = [];
    const vue = {
        computed: getter => ({ get value() { return getter(); } }),
        getCurrentScope: () => inScope ? {} : undefined,
        onScopeDispose: fn => disposals.push(fn),
        watch: (getter, callback, options) => watchers.push({getter, callback, options}),
    };
    const boundary = { ...shared,
        connectField(tag, host, latest) {
            const record = { tag, host, latest, disposed: 0, updates: 0 };
            connections.push(record);
            return { dispose() { record.disposed++; }, update() { record.updates++; } };
        },
        async focusField(host) { focus.push(host); },
    };
    const {useEuiField} = evaluateSource(resolve(root, 'packages/framework-forms/vue/index.ts'), id => {
        if (id === 'vue') return vue;
        if (id === '../shared/field.js') return boundary;
        throw Error(id);
    });
    return {useEuiField, connections, disposals, watchers, focus};
}
const host = tag => ({nodeType:1,localName:tag});
test('Vue composable requires an active setup/effect scope', () => {
    assert.throws(() => fixture(false).useEuiField('eui-input', () => ({value:'',onChange(){}})), /setup or effect scope/);
});
test('Vue getter keeps accepted model reactive and preserves all eleven domain values', () => {
    const values = ['a','b',false,0,[1],new Date(2024,1,29),'partial',null,.25,0,'#ABCDEF'];
    shared.fieldTags.forEach((tag,i) => {
        const f=fixture(); let options={value:values[i],onChange(){},disabled:false};
        const binding=f.useEuiField(tag,()=>options);
        assert.equal(binding.fieldProps.value.value,values[i]);
        assert.equal(binding.fieldProps.value.valueMode,shared.explicitMode(tag)?'controlled':undefined);
        options={...options,disabled:true,value:tag==='eui-dropdown'?undefined:values[i]};
        assert.equal(binding.fieldProps.value.disabled,true);
        assert.equal(binding.fieldProps.value.value,tag==='eui-dropdown'?null:values[i]);
    });
});
test('native and wrapper refs attach exactly once per root, replacement and null detach', () => {
    const f=fixture(), first=host('eui-input'), second=host('eui-input');
    const binding=f.useEuiField('eui-input',()=>({value:'seed',onChange(){}}));
    binding.ref({$el:first}); binding.ref(first); binding.ref({$el:first});
    assert.equal(f.connections.length,1);
    binding.ref({$el:second}); assert.equal(f.connections[0].disposed,1);
    binding.ref(null); binding.ref(null); assert.equal(f.connections[1].disposed,1);
    assert.throws(()=>binding.ref({$el:{nodeType:8}}),/expected eui-input/);
    assert.throws(()=>binding.ref(host('eui-slider')),/expected eui-input/);
    assert.equal(f.connections.length,2);
});
test('Vue native listener reads latest options and the application decides whether to accept', () => {
    const f=fixture(), accepted=[]; let options={value:'seed',onChange:()=>assert.fail('stale callback')};
    const field=f.useEuiField('eui-input',()=>options); field.ref(host('eui-input'));
    options={value:'seed',onChange:v=>accepted.push(v)};
    f.connections[0].latest().onChange('new'); assert.deepEqual(accepted,['new']); assert.equal(field.fieldProps.value.value,'seed');
    options={...options,value:'new'}; assert.equal(field.fieldProps.value.value,'new');
});
test('disabled changes update binding after render and guard imperative focus', async () => {
    const f=fixture(), element=host('eui-checkbox'); let disabled=false;
    const field=f.useEuiField('eui-checkbox',()=>({value:'false',disabled,onChange(){}}));
    field.ref({$el:element}); await field.focus(); assert.deepEqual(f.focus,[element]);
    disabled=true; assert.equal(f.watchers[0].getter(),true); assert.equal(f.watchers[0].options.flush,'post'); f.watchers[0].callback();
    assert.equal(f.connections[0].updates,1); await field.focus(); assert.equal(f.focus.length,1);
});
test('scope disposal is idempotent and rejects late ref attachment or focus', async () => {
    const f=fixture(); const field=f.useEuiField('eui-input',()=>({value:'',onChange(){}}));
    field.ref(host('eui-input')); f.disposals[0](); f.disposals[0](); field.ref(null); field.ref(host('eui-input'));
    await field.focus(); assert.equal(f.connections.length,1); assert.equal(f.connections[0].disposed,1); assert.deepEqual(f.focus,[]);
});
test('Vue Forms compilation and public entry are separate from generated wrappers', () => {
    const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
    const config=JSON.parse(readFileSync(resolve(root,'vue-forms-tsconfig.json'),'utf8'));
    assert.match(pkg.scripts['build:vue'],/tsc -p vue-forms-tsconfig.json/);
    assert.equal(config.compilerOptions.rootDir,'./packages/framework-forms');
    assert.deepEqual(pkg.exports['./vue/forms'],{types:'./dist-vue/forms/vue/index.d.ts',import:'./dist-vue/forms/vue/index.js'});
    assert.deepEqual(config.include,['packages/framework-forms/vue/**/*.ts']);
});
