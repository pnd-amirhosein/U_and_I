import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { evaluateSource, root } from '../helpers/component-source.mjs';
const field = evaluateSource(resolve(root, 'packages/framework-forms/shared/field.ts'), id => { throw Error(id); });
const { fieldTags, explicitMode, fieldValue, isFieldValue, connectField, ownsFieldFocus, focusField } = field;
const cases = {
    'eui-input': ['hello', 1], 'eui-textarea': ['', null], 'eui-dropdown': [false, undefined], 'eui-auto-complete': [0, undefined],
    'eui-chips': [[0, false], 'x'], 'eui-datepicker': [new Date(2024, 1, 29), new Date(NaN)], 'eui-checkbox': ['partial', true],
    'eui-radio-group': [null, 1], 'eui-slider': [.25, Infinity], 'eui-toggle': [2, .5], 'eui-color-picker': ['#AABBCC', 'red'],
};
function fixture(tag = 'eui-input') {
    const listeners = new Map(), docListeners = new Map(), attrs = new Map(), children = [], portals = new Map();
    const doc = { activeElement: null, getElementById: id => portals.get(id), addEventListener: (key, fn, capture) => { assert.equal(capture, true); docListeners.set(key, fn); }, removeEventListener: (key, fn, capture) => { assert.equal(capture, true); if(docListeners.get(key)===fn) docListeners.delete(key); } };
    const host = { localName: tag, nodeType: 1, isConnected: true, ownerDocument: doc, value: 'accepted', contains: el => el === host || children.includes(el), getAttribute: key => attrs.get(key) ?? null, querySelectorAll: () => [], matches: () => false, addEventListener: (key, fn) => listeners.set(key, fn), removeEventListener: (key, fn) => { if(listeners.get(key)===fn) listeners.delete(key); } };
    const changes = []; let touches = 0;
    let callbacks = { onChange: v => changes.push(v), onTouched: () => touches++ };
    const binding = connectField(tag, host, () => callbacks);
    function emit(detail, target = host, first = target) { listeners.get('valueChange')?.({detail, target, composedPath: () => [first,host]}); }
    function focus(target) { if(doc.activeElement) docListeners.get('focusout')?.({target:doc.activeElement}); doc.activeElement = target; if(target) docListeners.get('focusin')?.({target}); }
    return {host, doc, listeners, docListeners, attrs, children, portals, binding, changes, emit, focus, get touches(){return touches;}, setCallbacks(value){callbacks=value;}};
}
const tick = () => Promise.resolve();
test('all eleven field tags validate their domain, without coercing objects, falsy values, arrays or Dates', () => {
    assert.deepEqual([...fieldTags].sort(), Object.keys(cases).sort());
    for (const tag of fieldTags) { const [good,bad] = cases[tag]; assert.equal(isFieldValue(tag,good),true,tag); assert.equal(isFieldValue(tag,bad),false,tag); assert.equal(fieldValue(tag,good),good); }
    assert.equal(fieldValue('eui-dropdown',undefined),null); assert.equal(fieldValue('eui-auto-complete',undefined),null);
    assert.equal(isFieldValue('eui-slider',2),false); assert.equal(isFieldValue('eui-toggle',-1),false);
    assert.equal(isFieldValue('eui-checkbox','null'),true); assert.equal(isFieldValue('eui-datepicker',null),true);
});
test('explicit controlled mode applies only to six components that declare it', () => {
    assert.deepEqual(fieldTags.filter(explicitMode).sort(), ['eui-input','eui-textarea','eui-checkbox','eui-radio-group','eui-slider','eui-toggle'].sort());
});
test('canonical requests leave the accepted host value to React and reject nested or malformed events', () => {
    for(const tag of fieldTags) { const f=fixture(tag); const [good,bad]=cases[tag]; const child={nodeType:1}; f.emit(good,child); f.emit(good,f.host,child); f.emit(bad); f.emit(good); assert.deepEqual(f.changes,[good],tag); assert.equal(f.host.value,'accepted'); f.binding.dispose(); }
});
test('disabled, readonly and disconnected fields ignore requests; latest committed callback is used', () => {
    const f=fixture(); const next=[];
    f.host.disabled=true;f.emit('x');f.host.disabled=false;f.host.matches=()=>true;f.emit('x');f.host.matches=()=>false;f.host.readonly=true;f.emit('x');f.host.readonly=false;f.host.isConnected=false;f.emit('x');f.host.isConnected=true;
    f.setCallbacks({disabled:true,onChange:v=>next.push(v)});f.emit('x');f.setCallbacks({onChange:v=>next.push(v)});f.emit('new');assert.deepEqual(f.changes,[]);assert.deepEqual(next,['new']);
});
test('focus ownership includes linked open detached editors, not arbitrary document nodes', async () => {
    const f=fixture('eui-datepicker'), child={nodeType:1}, inside={nodeType:1}, outside={nodeType:1};
    f.children.push(child); f.attrs.set('aria-controls','other editor'); f.attrs.set('aria-expanded','true'); f.portals.set('editor',{contains:el=>el===inside});
    assert.equal(ownsFieldFocus(f.host,inside),true); f.focus(child); f.focus(inside); await tick(); assert.equal(f.touches,0);
    f.focus(outside); await tick(); assert.equal(f.touches,1); f.focus(child); f.attrs.set('aria-expanded','false'); f.focus(inside); await tick(); assert.equal(f.touches,2);
});
test('disabling or disposing cancels pending touched callbacks and removes listeners', async () => {
    const f=fixture(); const outside={nodeType:1}; f.focus(f.host); f.focus(outside); f.host.disabled=true;f.binding.update();await tick();assert.equal(f.touches,0);
    f.host.disabled=false;f.focus(f.host);f.focus(outside);f.binding.dispose();f.binding.dispose();await tick();assert.equal(f.touches,0);assert.equal(f.listeners.size,0);assert.equal(f.docListeners.size,0);
});
test('repeated attachment and detach never retain callbacks or document listeners', async () => {
    const f=fixture();f.binding.dispose();for(let i=0;i<50;i++){const connection=connectField('eui-input',f.host,()=>({onChange:v=>f.changes.push(v)}));f.emit(String(i));connection.dispose();f.emit('stale');assert.equal(f.listeners.size,0);assert.equal(f.docListeners.size,0);}assert.equal(f.changes.length,50);assert.throws(()=>connectField('eui-slider',f.host,()=>({onChange(){}})),/expected eui-slider/);
});
test('focus delegates to public method and falls back to rendered enabled keyboard target', async () => {
    const f=fixture();let calls=0;f.host.setFocus=async()=>{calls++;};await focusField(f.host);assert.equal(calls,1);f.host.disabled=true;await focusField(f.host);assert.equal(calls,1);f.host.disabled=false;delete f.host.setFocus;
    const target={tabIndex:0,closest:()=>null,getClientRects:()=>[{}],focus:options=>{assert.equal(options.preventScroll,true);calls++;}};f.host.querySelectorAll=()=>[target];await focusField(f.host);assert.equal(calls,2);f.host.isConnected=false;await focusField(f.host);assert.equal(calls,2);
});
test('handwritten React Forms build is separate from generated wrappers and published as opt-in entry', () => {
    const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));const config=JSON.parse(readFileSync(resolve(root,'react-forms-tsconfig.json'),'utf8'));
    assert.match(pkg.scripts['build:react'],/tsc -p react-forms-tsconfig.json/);assert.equal(config.compilerOptions.rootDir,'./packages/framework-forms');assert.equal(pkg.exports['./react/forms'].import,'./dist-react/forms/react/index.js');assert.equal(pkg.exports['./react/forms'].types,'./dist-react/forms/react/index.d.ts');
});

test('focus fallback reaches the open shadow checkbox keyboard target, not a light-DOM child', async () => {
    const f = fixture('eui-checkbox');
    let focused = 0;
    const target = { tabIndex: 0, closest: () => null, getClientRects: () => [{}], focus: options => {
        assert.equal(options.preventScroll, true); focused++;
    } };
    f.host.shadowRoot = { querySelectorAll: () => [target] };
    f.host.querySelectorAll = () => { throw Error('unexpected light DOM search'); };
    await focusField(f.host); assert.equal(focused, 1);
    f.host.disabled = true; await focusField(f.host); assert.equal(focused, 1);
    f.host.disabled = false; target.tabIndex = -1; await focusField(f.host); assert.equal(focused, 1);
    target.tabIndex = 0; target.closest = () => ({}); await focusField(f.host); assert.equal(focused, 1);
    f.host.isConnected = false; await focusField(f.host); assert.equal(focused, 1);
});
