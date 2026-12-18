import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';

const actions = (c, legacy) => {
    const values = [], events = [];
    c.valueChange = { emit: v => values.push(v) };
    c[legacy] = { emit: v => events.push(v) };
    return { values, events };
};
const tabs = c => nodes(c.render(), n => n.props.role === 'tab').map(n => n.props);
const tree = c => nodes(c.render(), n => n.props.role === 'treeitem').map(n => n.props);
const steps = c => nodes(c.render(), withClass('bottom')).map(n => n.props);
const page = c => nodes(c.render(), n => n.props['aria-current'] === 'page')[0]?.props.key;
const key = (name, target = {}) => ({ key: name, target, currentTarget: target, preventDefault() {}, stopPropagation() {} });

test('Tab keeps source indices while skipping invalid entries and uses one fallback tab stop', () => {
    const c = component('tab', 'EUITab');
    const { values, events } = actions(c, 'itemSelected');
    c.data = [null, { title: 'A' }, 12, { title: 'B' }];
    c.valueMode = 'controlled'; c.value = 2; c.componentWillLoad();
    assert.deepEqual(tabs(c).map(p => [p['aria-selected'], p.tabindex]), [['false', 0], ['false', -1]]);
    tabs(c)[1].onClick();
    assert.deepEqual(values, [3]); assert.deepEqual(events, [3]); assert.equal(c.value, 2);
    c.value = 3; c.valueChanged();
    assert.deepEqual(tabs(c).map(p => p['aria-selected']), ['false', 'true']);
    c.data = null; assert.deepEqual(tabs(c), []); assert.equal(c.value, 3);
});

test('Tab rejects invalid indices and obsolete callbacks after reorder or removal', () => {
    const c = component('tab', 'EUITab'); const { values, events } = actions(c, 'itemSelected');
    const a = { title: 'A' }, b = { title: 'B' }; c.data = [a,b]; c.componentWillLoad();
    const old = tabs(c)[1]; c.data = [b,a]; old.onClick(); old.onKeyDown(key('Enter'));
    for (const i of [-1, 2, .5, NaN, Infinity, '1']) c.changeSelected(i);
    assert.deepEqual(events, []); assert.deepEqual(values, []);
    tabs(c)[1].onClick(); assert.deepEqual(values, [1]); assert.equal(c.currentTab, 1);
    c.data = [b]; assert.equal(tabs(c)[0]['aria-selected'], 'false'); assert.equal(tabs(c)[0].tabindex, 0);
    assert.equal(c.currentTab, 1);
});

test('Tab observes legacy selectedTab updates without overriding canonical value', () => {
    const c = component('tab', 'EUITab'); const { events, values } = actions(c, 'itemSelected');
    c.data = [{title:'A'}, {title:'B'}]; c.componentWillLoad();
    c.selectedTab = 1; c.legacySelectionChanged(); assert.equal(tabs(c)[1]['aria-selected'], 'true');
    c.value = 0; c.valueChanged(); c.legacySelectionChanged(); assert.equal(tabs(c)[0]['aria-selected'], 'true');
    assert.deepEqual(events, []); assert.deepEqual(values, []);
});

test('Tab resets roving focus when a same-length dataset is replaced', () => {
    const c = component('tab', 'EUITab'); c.data = [{title:'A'}, {title:'B'}]; c.componentWillLoad();
    const parent = { children: [] }; parent.children = Array.from({length:2}, () => ({parentElement:parent,hasAttribute:()=>true,focus(){}}));
    tabs(c)[1].onFocus({currentTarget:parent.children[1]}); assert.equal(tabs(c)[1].tabindex, 0);
    c.data = [{title:'C'}, {title:'D'}]; assert.deepEqual(tabs(c).map(p=>p.tabindex),[0,-1]);
});

test('Tree skips circular ancestor edges and invalid children but retains shared records', () => {
    const c = component('tree', 'EUITree');
    const a = {Title:'A'}, b = {Title:'B'}, shared = {Title:'Shared'};
    a.Children = [null,b,shared]; b.Children = [a,shared]; c.data = [a, shared, null, {Title:'Bad',Children:'not an array'}];
    const rows = tree(c);
    assert.deepEqual(rows.map(p=>p['data-eui-tree-path']), ['0','0.1','0.1.1','0.2','1','3']);
    assert.deepEqual(rows.filter(p=>p['aria-label']==='Shared').map(p=>p['aria-expanded']),[undefined,undefined,undefined]);
    assert.equal(rows.filter(p=>p.tabindex===0).length,1);
    c.data = {}; assert.deepEqual(tree(c),[]);
});

test('Tree caps pathological depth before recursive JSX exceeds a safe stack', () => {
    const c = component('tree', 'EUITree'); const root = {Title:'0'}; let current = root;
    for(let i=1;i<2000;i++){const child={Title:String(i)};current.Children=[child];current=child;}
    c.data=[root]; assert.equal(tree(c).length,128);
});

test('Tree keyboard enters the first valid child and stale handlers cannot select removed nodes', () => {
    const c = component('tree', 'EUITree'); let calls=0;
    const child={Title:'Child',Action:()=>calls++}, root={Title:'Root',id:'r',Children:[null,child]};
    c.data=[root];c.collapse=true;const focus=[];
    const items=['0','0.1'].map(path=>({closest:()=>c.hostEl,getAttribute:()=>path,focus:()=>focus.push(path)}));
    c.hostEl.querySelectorAll=()=>items;
    tree(c)[0].onKeyDown(key('ArrowRight',items[0])); tree(c)[0].onKeyDown(key('ArrowRight',items[0]));
    assert.equal(focus.at(-1),'0.1'); const stale=tree(c)[1]; const staleClick=nodes(c.render(),withClass('tree-item'))[1].props.onClick;
    root.Children=[{Title:'New'}]; stale.onKeyDown(key('Enter',items[1])); staleClick(); assert.equal(calls,0);
    assert.equal(tree(c).filter(p=>p.tabindex===0).length,1);
});

test('Tree retains active object identity across reorder and rejects hidden branch activation', () => {
    const c=component('tree','EUITree'); let calls=0;
    const child={Title:'Child',Action:()=>calls++}, parent={id:'p',Title:'Parent',Children:[child]}, other={Title:'Other'};
    c.data=[parent,other];c.collapse=true;c.toggle(parent);c.render();c.focusPath('0.0',false);
    c.data=[other,parent];assert.equal(tree(c).find(p=>p.tabindex===0)['data-eui-tree-path'],'1.0');
    const click=nodes(c.render(),withClass('tree-item'))[2].props.onClick;
    c.toggle(parent); click(); assert.equal(calls,0);
    assert.equal(tree(c).filter(p=>p.tabindex===0).length,1);
});

test('Tree handles malformed actions as absent and names malformed labels', () => {
    const c=component('tree','EUITree');const item={Title:{},Action:'not a function'};c.data=[item];
    const row=tree(c)[0];assert.equal(row['aria-label'],'Untitled item');row.onKeyDown(key('Enter'));assert.equal(c.selected,item);
});

test('Stepper clamps fractional and invalid indices, retains completion and controlled ownership', () => {
    const c=component('stepper','EUIStepper'); c.steps=['A','B'];c.valueMode='controlled';c.value=NaN;c.componentWillLoad();
    assert.equal(steps(c)[0]['aria-current'],'step');assert.ok(Number.isNaN(c.value));
    c.value=1.9;assert.equal(steps(c)[1]['aria-current'],'step');assert.equal(c.value,1.9);
    c.value=100;assert.equal(steps(c).filter(p=>p['aria-current']).length,0);
    c.steps=null;assert.deepEqual(steps(c),[]);assert.equal(c.value,100);
});

test('Stepper rejects old step callbacks and deduplicates rapid local actions against live state', () => {
    const c=component('stepper','EUIStepper');const {values,events}=actions(c,'stepSelect');
    c.steps=['A','B'];c.defaultValue=0;c.componentWillLoad();const old=steps(c)[1];
    old.onClick();old.onClick();assert.deepEqual(events,[1,1]);assert.deepEqual(values,[1]);
    c.steps=['A'];old.onClick();assert.deepEqual(events,[1,1]);assert.equal(c.localValue,1);
    c.steps=['A','C'];old.onKeyDown(key('Enter'));assert.deepEqual(values,[1]);
    c.steps[0]='Changed';const first=steps(c)[0];c.steps[0]='Replacement';first.onClick();assert.deepEqual(events,[1,1]);
});

test('Paginator derives rendered pages from the live total and keeps minimum-one policy', () => {
    const c=component('paginator','EUIPaginator'); c.totalPages=10;c.value=9;c.valueMode='controlled';c.componentWillLoad();
    c.totalPages=3;assert.equal(page(c),'page-3');assert.equal(c.value,9);
    c.totalPages=0;assert.equal(page(c),'page-1');assert.deepEqual(c.getPagination(NaN,Infinity),[1]);
    c.totalPages=Number.MAX_SAFE_INTEGER; c.value=Number.MAX_SAFE_INTEGER;
    assert.equal(page(c),`page-${Number.MAX_SAFE_INTEGER}`);assert.ok(c.getPagination(c.totalPages,c.value).length<=7);
});

test('Paginator uses live accepted pages for rapid next/previous and ignores obsolete page buttons', () => {
    const c=component('paginator','EUIPaginator');const {values,events}=actions(c,'currentPage');c.totalPages=10;c.defaultCurrentPage=4;c.componentWillLoad();
    const original=c.render(), next=nodes(original,withClass('next-button'))[0].props.onClick;
    next();next();assert.deepEqual(values,[5,6]);assert.equal(page(c),'page-6');
    const old=nodes(original,n=>n.props.key==='page-3')[0].props;old.onClick();assert.deepEqual(events,[5,6]);
    c.totalPages=2;next();assert.equal(page(c),'page-2');assert.deepEqual(values,[5,6]);
});

test('Breadcrumb skips invalid records and identifies the last rendered location', () => {
    const c=component('breadcrumb','EUIBreadcrumb');const {events}=actions(c,'itemClick');const item={id:1,title:'Home',action:'invalid'};
    c.data=[null,item,undefined,12]; const crumbs=nodes(c.render(),withClass('brd--item'));
    assert.equal(crumbs.length,1);assert.equal(crumbs[0].props['aria-current'],'page');
    crumbs[0].props.onClick();assert.deepEqual(events,[item]);c.data=[];crumbs[0].props.onClick();assert.deepEqual(events,[item]);
    c.data=null;assert.equal(nodes(c.render(),withClass('brd--item')).length,0);
});

test('Side Nav observes slotted text and child changes and cleans up on detach/reconnect', () => {
    const c=component('side-nav','EUISidenav');const observers=[];let measures=0;
    class Observer {constructor(callback){this.callback=callback;observers.push(this);}observe(host,options){this.host=host;this.options=options;}disconnect(){this.closed=true;}}
    c.hostEl.ownerDocument={defaultView:{MutationObserver:Observer}};c.measureRail=()=>measures++;
    c.connectedCallback();c.componentDidLoad();assert.equal(observers.length,1);assert.equal(measures,1);
    assert.deepEqual(observers[0].options,{childList:true,subtree:true,characterData:true});
    observers[0].callback();c.onRailEnter();c.onRailFocus();assert.equal(measures,4);
    c.disconnectedCallback();assert.equal(observers[0].closed,true);c.connectedCallback();observers[0].callback();assert.equal(measures,4);
    observers[1].callback();assert.equal(measures,5);c.hostEl.isConnected=false;observers[1].callback();assert.equal(measures,5);
});

test('Side Nav clears invalid viewport measurements instead of writing NaN CSS', () => {
    const c=component('side-nav','EUISidenav');const properties=new Map();const nav={style:{setProperty:(k,v)=>properties.set(k,v),removeProperty:k=>properties.delete(k)},getBoundingClientRect:()=>({left:NaN,right:NaN})};
    c.hostEl.querySelector=()=>nav;c.hostEl.ownerDocument={documentElement:{clientWidth:320}};c.measureExpandedWidth=()=>{};
    properties.set('--snv-available-width','100px');c.updateAvailableWidth();assert.equal(properties.has('--snv-available-width'),false);
});

test('Navigation focus recovery restores an owned stop only after a focused row disappears', () => {
    for (const [folder,name] of [['tab','EUITab'],['tree','EUITree'],['paginator','EUIPaginator']]) {
        const c=component(folder,name);const host=c.hostEl;host.localName=`eui-${folder}`;
        let focuses=0;const owned={matches:()=>true,closest:()=>host,isConnected:true};
        const body={};host.ownerDocument={body,activeElement:owned};
        host.querySelectorAll=()=>[{closest:()=>({}),focus:()=>assert.fail('nested control')},{closest:()=>host,focus:()=>focuses++}];
        c.componentWillRender();c.componentDidRender();assert.equal(focuses,0);
        c.componentWillRender();owned.isConnected=false;host.ownerDocument.activeElement=body;c.componentDidRender();assert.equal(focuses,1);
        owned.isConnected=true;host.ownerDocument.activeElement=owned;c.componentWillRender();owned.isConnected=false;host.ownerDocument.activeElement={};c.componentDidRender();assert.equal(focuses,1);
    }
});


test('Side Nav never forwards host measurement CSS as a Stencil style string on rerender', () => {
    const c=component('side-nav','EUISidenav');
    const panel=()=>nodes(c.render(),withClass('snv'))[0].props;
    c.styleValue='background-color: red; --panel-accent: blue';
    c.nativeAttrs={'data-qa':'before'};
    assert.deepEqual(panel().style,{backgroundColor:'red','--panel-accent':'blue'});
    // The real measurement writes to host.style, which becomes an HTML style
    // attribute before the next reactive nativeAttrs update.
    c.hostEl.attributes=[{name:'style',value:'--snv-rail-width: calc(44px + var(--space-2xl)); color: green;'},{name:'title',value:'Navigation'}];
    c.nativeAttrs={'data-qa':'after'};
    const after=panel();
    assert.deepEqual(after.style,{backgroundColor:'red','--panel-accent':'blue'});
    assert.equal(after['data-qa'],'after');assert.equal(after.title,'Navigation');
    assert.equal(after.style['--snv-rail-width'],undefined);
    assert.equal(c.hostEl.attributes[0].value,'--snv-rail-width: calc(44px + var(--space-2xl)); color: green;');
    c.styleValue=undefined;assert.equal(panel().style,undefined);
});

test('Side Nav normalizes explicit CSS strings and preserves style-object overrides and fallback', () => {
    const c=component('side-nav','EUISidenav');
    const panel=()=>nodes(c.render(),withClass('snv'))[0].props;
    c.styleValue='color: red';
    c.nativeAttrs={style:'min-width: 20px; --panel-accent: blue','aria-label':'Projects'};
    assert.deepEqual(panel().style,{minWidth:'20px','--panel-accent':'blue'});
    assert.equal(panel()['aria-label'],'Projects');
    const style={color:'green'};c.nativeAttrs={style};assert.deepEqual(panel().style,style);
    c.nativeAttrs={};assert.deepEqual(panel().style,{color:'red'});
});
