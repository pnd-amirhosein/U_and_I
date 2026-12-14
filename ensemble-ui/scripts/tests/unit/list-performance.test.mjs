import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, evaluateSource, root, nodes } from '../helpers/component-source.mjs';
import { join } from 'node:path';
const modules=new Map();
function helper(name){if(!modules.has(name))modules.set(name,evaluateSource(join(root,`packages/core/utils/helpers/${name}.ts`),id=>helper(id.slice(2))));return modules.get(name);}
const {searchOptions,selectionOptions,selectionMembership}=helper('selectionData');
const {deepEqual,deepGet}=helper('deep');
const {makeTree}=await import('../../performance/fixtures.mjs');

test('single-field search reads once, matches fallback labels and reads mutable data live',()=>{
    let reads=0;const item={get label(){reads++;return 'Alpha';}};
    assert.deepEqual(searchOptions([item],'label','missing'),[]);assert.equal(reads,1);
    const row={label:'old'};assert.deepEqual(searchOptions([row],'label','old'),[row]);row.label='new';assert.deepEqual(searchOptions([row],'label','old'),[]);
    assert.deepEqual(searchOptions([{name:'Fallback'}],'label','fallback'),[{name:'Fallback'}]);
    assert.deepEqual(searchOptions([false,0,'',null,undefined],'label',''),[false,0,'']);
});
test('direct and nested field lookup preserve terminal arrays, falsy values, getters and label cap',()=>{
    const row={name:[{undefined:'a'},{undefined:['ignored']}],nested:[{label:'one'},{label:'two'},{label:'three'},{label:'needle'}]};
    assert.deepEqual(deepGet(row,'name'),['a']);assert.deepEqual(deepGet(row,'nested.label'),['one','two','three','needle']);
    assert.deepEqual(searchOptions([row],'nested.label','needle'),[row]);
    assert.deepEqual(deepGet({x:0},'x'),[0]);assert.deepEqual(deepGet({x:false},'x'),[false]);assert.deepEqual(deepGet({x:null},'x'),[null]);
    const bad={get label(){throw Error('bad');},name:'fallback'};assert.deepEqual(searchOptions([bad],'label','fallback'),[bad]);
});
test('selection snapshot preserves distinct records, deduplication and source order',()=>{
    const a={label:'same'},b={label:'same'};const items=[null,a,undefined,b,a,false,0,-0,NaN,NaN,, ''];
    assert.deepEqual(selectionOptions(items),[a,b,false,0,NaN,'']);assert.equal(items.length,12);
});
test('indexed membership agrees with structural equality across primitive and object domains',()=>{
    const a={label:'a'},b={label:'a'};a.self=a;b.self=b;
    const fn=()=>{},map=new Map(),date=new Date(0),selected=[a,date,map,fn,[],NaN,-0,false,'',undefined,null];
    const candidates=[...selected,b,new Date(0),new Date(1),new Map(),()=>{}, {},[],0,1,true,Symbol('x'),[1]];
    const contains=selectionMembership(selected);for(const item of candidates)assert.equal(contains(item),selected.some(x=>deepEqual(x,item)));
    a.label='new';assert.equal(contains(b),false);assert.equal(selectionMembership([b])(b),true);
});
test('5,000 primitive options use operation-scoped membership and preserve duplicate accepted values',()=>{
    const items=Array.from({length:5000},(_,i)=>i);const selected=items.filter(i=>i%10===0);selected.push(0);
    const contains=selectionMembership(selected);assert.equal(items.filter(contains).length,500);assert.equal(selected.length,501);
    assert.equal(selectionMembership([1])(0),false);
});
test('Tree projects 5,000 nodes in order with cycle handling, collapsed visibility and live edits',()=>{
    const c=component('tree','EUITree');c.data=makeTree(5000);assert.equal(c.visibleRows().length,5000);
    c.collapse=true;assert.equal(c.visibleRows().length,500);const parent=c.data[1];c.toggle(parent);assert.equal(c.visibleRows().length,509);
    parent.Children.push(parent);assert.equal(c.visibleRows().length,509);parent.Children.push({Title:'new'});assert.equal(c.visibleRows().length,510);
    const rows=c.visibleRows();assert.equal(rows.find(r=>r.node.Title==='new').path,'1.10');
});
test('Tree reuses one projection during keyboard navigation and repairs only changed tab stops',()=>{
    const c=component('tree','EUITree');c.data=[{Title:'A'},{Title:'B'},{Title:'C'}];const view=c.render();let reads=0,writes=0;const focus=[];
    const original=c.visibleRows.bind(c);c.visibleRows=(...args)=>{reads++;return original(...args);};
    const items=c.data.map((_,i)=>{let tab=i===0?0:-1;return {get tabIndex(){return tab;},set tabIndex(v){writes++;tab=v;},closest:()=>c.hostEl,getAttribute:()=>String(i),focus:()=>focus.push(i)};});
    c.hostEl.querySelectorAll=()=>items;
    const first=nodes(view,n=>n.props.role==='treeitem')[0];first.props.onKeyDown({target:items[0],currentTarget:items[0],key:'ArrowDown',preventDefault(){},stopPropagation(){}});
    assert.equal(reads,1);assert.equal(writes,2);assert.deepEqual(focus,[1]);assert.deepEqual(items.map(x=>x.tabIndex),[-1,0,-1]);
    c.focusPath('1',false);assert.equal(writes,2);
});
