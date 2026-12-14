import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { component, evaluateSource, nodes, root } from '../helpers/component-source.mjs';
const modules = new Map();
function helper(name) {
    if (!modules.has(name)) modules.set(name, evaluateSource(join(root, `packages/core/utils/helpers/${name}.ts`), id => helper(id.slice(2))));
    return modules.get(name);
}

test('style cache returns independent objects, respects replacement and handles overflow', () => {
    const { parseStyleString } = helper('parseStyle');
    const raw = 'color:red; --Accent:blue; width:calc(2px + 1em)';
    const first = parseStyleString(raw); first.color = 'green'; delete first['--Accent'];
    assert.deepEqual(parseStyleString(raw), {color:'red','--Accent':'blue',width:'calc(2px + 1em)'});
    assert.deepEqual(parseStyleString('color:blue'), {color:'blue'});
    for(let i=0;i<150;i++) assert.deepEqual(parseStyleString(`width:${i}px`),{width:`${i}px`});
    assert.equal(parseStyleString(raw).color,'red');
    const long='x'.repeat(3000); assert.deepEqual(parseStyleString(`--long:${long}`),{'--long':long});
    assert.deepEqual(parseStyleString('broken'),{}); assert.equal(parseStyleString(undefined),undefined);
});

test('attribute filtering reads live values and current exclusions, never caches consumer objects', () => {
    const { getNativeAttributes } = helper('nativeAttributes');
    const a=[{name:'style-value',value:'skip'},{name:'foo-bar',value:'first'},{name:'title',value:'A'},{name:'__proto__',value:'safe'}];
    const exclusions=['fooBar'];
    const first=getNativeAttributes(a,exclusions);assert.equal(first['foo-bar'],undefined);assert.equal(Object.hasOwn(first,'__proto__'),true);
    first.title='tampered';a[2].value='B';exclusions[0]='title';
    assert.deepEqual(getNativeAttributes(a,exclusions),Object.fromEntries([['foo-bar','first'],['__proto__','safe']]));
    for(let i=0;i<150;i++)getNativeAttributes(a,[`field${i}`]);
    assert.equal(getNativeAttributes(a,['fooBar']).title,'B');
});

test('icon paint cache separates types, source replacements and brand artwork across cache churn', () => {
    const { inheritIconPaint } = evaluateSource(join(root,'src/components/icon/iconPaint.ts'),id=>assert.fail(id));
    const svg='<svg fill="none"><path fill="black"/></svg>';
    const filled='<svg fill="currentColor"><path fill="inherit"/></svg>';
    assert.equal(inheritIconPaint(svg,'check','micro'),filled);
    assert.equal(inheritIconPaint(svg,'check','outline'),'<svg fill="none"><path fill="currentColor"/></svg>');
    const changed=svg.replace('<path','<path id="changed"');
    assert.match(inheritIconPaint(changed,'check','micro'),/id="changed"/);
    assert.equal(inheritIconPaint(svg,'check','micro'),filled);
    assert.equal(inheritIconPaint(svg,'angular','micro'),svg);
    for(let i=0;i<150;i++)inheritIconPaint(svg,`fixture${i}`,'micro');
    assert.equal(inheritIconPaint(svg,'check','micro'),filled);
    const huge=svg.replace('<path','<path id="'+ 'x'.repeat(9000)+'"'); assert.match(inheritIconPaint(huge,'check','micro'),/fill="inherit"/);
});

for(const [folder,name] of [['input','EUIInput'],['textarea','EUITextarea']]) {
    test(`${folder} retains validation state identity only while result is equivalent`,()=>{
        const c=component(folder,name);let calls=0,writes=0,result=true;
        c.validation={custom:()=>{calls++;return result;}};
        c.inputEl={setCustomValidity:()=>writes++};
        c.updateValidation();const initial=c.validationResult;
        c.updateValidation();assert.equal(c.validationResult,initial);assert.equal(calls,2);
        result='';c.updateValidation();const empty=c.validationResult;assert.deepEqual(empty,{valid:false,message:''});
        c.updateValidation();assert.equal(c.validationResult,empty);
        result=false;c.updateValidation();assert.notEqual(c.validationResult,empty);assert.deepEqual(c.validationResult,{valid:false});
        result='different';c.updateValidation();assert.deepEqual(c.validationResult,{valid:false,message:'different'});
        result=true;c.updateValidation();assert.deepEqual(c.validationResult,{valid:true});assert.equal(calls,7);assert.equal(writes,7);
    });
}

test('combobox sync avoids unchanged writes but repairs live DOM and clears obsolete references',()=>{
    const { SelectionNavigation }=helper('selectionNavigation');
    let writes=0,publishes=0;
    const attrs=new Map();const field={getAttribute:n=>attrs.get(n)??null,setAttribute:(n,v)=>{writes++;attrs.set(n,v);},removeAttribute:n=>{writes++;attrs.delete(n);}};
    const nav=new SelectionNavigation(()=>publishes++);
    // Focus the unit on synchronization; attach/keyboard/scroll behavior has its own suite.
    nav.field=field;nav.sync();assert.equal(writes,4);assert.equal(publishes,1);
    nav.sync();assert.equal(writes,4);assert.equal(publishes,1);
    attrs.set('aria-expanded','true');attrs.set('aria-controls','obsolete');nav.sync();assert.equal(writes,6);assert.equal(publishes,1);
    assert.equal(attrs.get('aria-expanded'),'false');assert.equal(attrs.has('aria-controls'),false);
    nav.popup={id:'list'};nav.options=[{id:'item'}];nav.active=0;nav.sync();assert.equal(writes,9);assert.equal(publishes,2);
    nav.options=[];nav.active=-1;nav.popup=undefined;nav.sync();assert.equal(writes,12);assert.equal(publishes,3);
});

test('radio tab-stop synchronization avoids redundant writes and repairs selection or replacement',()=>{
    const {syncRadioTabStops}=helper('radioFocus');let writes=0;
    const group={};const make=()=>{let tabIndex=0,attribute=null;const input={get tabIndex(){return tabIndex;},set tabIndex(v){writes++;tabIndex=v;attribute=String(v);},getAttribute:()=>attribute,matches:()=>false};return {checked:false,input,closest:()=>group,querySelector:()=>input};};
    const entries=[make(),make(),make()];entries[0].checked=true;group.querySelectorAll=()=>entries;
    syncRadioTabStops(group);assert.equal(writes,3);syncRadioTabStops(group);assert.equal(writes,3);
    entries[0].checked=false;entries[1].checked=true;syncRadioTabStops(group);assert.equal(writes,5);assert.deepEqual(entries.map(e=>e.input.tabIndex),[-1,0,-1]);
    entries[1].disabled=true;syncRadioTabStops(group);assert.equal(writes,7);assert.deepEqual(entries.map(e=>e.input.tabIndex),[0,-1,-1]);
    entries[2]=make();syncRadioTabStops(group);assert.equal(writes,8);
});

// An older framework hydration path can serialize a reserved ref onto a custom host.
test('Input keeps its actual JSX ref callback when the host contains framework metadata', () => {
    const c=component('input','EUIInput');
    const attributes=[{name:'ref',value:'[object Object]'},{name:'key',value:'row-1'},
        {name:'name',value:'customer'},{name:'aria-label',value:'Customer'},{name:'data-test',value:'kept'}];
    c.hostEl.attributes=attributes;
    const [editor]=nodes(c.render(),node=>node.tag==='input');
    assert.equal(typeof editor.props.ref,'function');
    assert.equal(editor.props.key,undefined);
    assert.equal(editor.props.name,'customer');
    assert.equal(editor.props['aria-label'],'Customer');
    assert.equal(editor.props['data-test'],'kept');
    const native={value:'seed'};
    editor.props.ref(native);
    assert.equal(c.inputEl,native);
    assert.equal(attributes[0].value,'[object Object]');
});
