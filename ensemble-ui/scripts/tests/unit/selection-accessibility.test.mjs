import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';
import { resourceScenarios } from '../../performance/resource-fixture.mjs';

const types = [['dropdown','EUIDropdown','dropdownEl'], ['autocomplete','EUIAutoComplete','dropdownEl'], ['chips','EUIChips','chipsEl']];
const key = (target, name, extra = {}) => ({ target, key: name, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...extra });

function fixture(t, folder, name) {
    const previous = globalThis.document;
    const document = { activeElement: null, documentElement: { lang: "en" } };
    class Element extends EventTarget {
        constructor(tag) { super(); this.tag = tag; this.ownerDocument = document; }
        id = ''; attrs = new Map(); classes = new Set(); style = {}; children = []; isConnected = true;
        scrollTop = 0; clientTop = 0; clientHeight = 40; hidden = false; tabIndex = -1;
        set className(v) { this.classes = new Set(v.split(/\s+/).filter(Boolean)); }
        get className() { return [...this.classes].join(' '); }
        classList = { add: (...names) => names.forEach(n=>this.classes.add(n)), remove: (...names) => names.forEach(n=>this.classes.delete(n)), contains: n=>this.classes.has(n) };
        setAttribute(n,v) { this.attrs.set(n,String(v)); }
        getAttribute(n) { return this.attrs.get(n) ?? null; }
        removeAttribute(n) { this.attrs.delete(n); }
        appendChild(e) { if(e.tag==='#fragment'){this.fragmentAppends=(this.fragmentAppends??0)+1;for(const child of e.children.splice(0))this.appendChild(child);return e;} this.children.push(e); e.parentElement = this; return e; }
        set innerHTML(v) { assert.equal(v,''); this.children = []; }
        remove() { this.isConnected=false; if (this.parentElement) this.parentElement.children=this.parentElement.children.filter(e=>e!==this); }
        contains(e) { return e===this || this.children.some(c=>c.contains(e)); }
        focus() { document.activeElement=this; }
        matches() { return false; }
        click() { this.onclick?.(); this.dispatchEvent(new Event('click')); }
        getBoundingClientRect() { const top=this.tag==='li'?this.parentElement.children.indexOf(this)*20-this.parentElement.scrollTop:0; return { top,bottom:top+(this.tag==='li'?20:40) }; }
        querySelectorAll() { return this.children.filter(c=>!c.hidden).flatMap(c=>c.tag==='eui-icon'&&c.getAttribute('role')==='button'?[c]:c.querySelectorAll()); }
    }
    document.body = new Element('body'); document.createElement = tag => new Element(tag); document.createDocumentFragment = () => new Element('#fragment'); globalThis.document=document;
    t.after(()=>{ if(previous===undefined) delete globalThis.document; else globalThis.document=previous; });
    const c=component(folder,name), field=new Element('input'), input=new Element('eui-input'), counter=new Element('span');
    c.hostEl.querySelector = selector => selector==='eui-input input'?field:selector==='eui-input'?input:null;
    c.hostEl.ownerDocument = document; c.counterEl=counter;
    const changes=[], legacy=[]; c.valueChange={emit:v=>changes.push(v)}; c.itemSelected={emit:v=>legacy.push(v)};
    const press=(name,extra)=>{ const e=key(field,name,extra); c.handleSelectionKey(e); return e; };
    const renderField=()=>nodes(c.render(),n=>n.tag==='eui-input')[0].props.nativeAttrs;
    return {c,field,counter,document,changes,legacy,press,renderField,Element};
}

for (const [folder,name,popupField] of types) {
    test(`${folder}: native combobox opens, moves, scrolls and commits through existing domain handlers`, async t=>{
        const f=fixture(t,folder,name), {c,field,press,changes,legacy,renderField}=f;
        const data=['one','two','three','four']; c.data=data; c.fetchSuggestions=async()=>data; c.componentWillLoad();
        assert.equal(renderField().role,'combobox'); assert.equal(renderField()['aria-expanded'],'false');
        field.focus(); assert.equal(press('ArrowDown').prevented,true); await Promise.resolve();
        const popup=c[popupField]; assert.ok(popup); assert.equal(popup.fragmentAppends,1); assert.equal(popup.getAttribute('role'),'listbox'); assert.equal(popup.tabIndex,-1);
        assert.equal(field.getAttribute('aria-expanded'),'true'); assert.equal(field.getAttribute('aria-controls'),popup.id);
        assert.equal(field.getAttribute('aria-activedescendant'),popup.children[0].id);
        assert.equal(popup.children[0].getAttribute('role'),'option'); assert.equal(popup.children[0].getAttribute('aria-selected'),'false');
        assert.equal(popup.children[0].classList.contains('keyboard-active'),true);
        press('ArrowDown');press('ArrowDown');press('ArrowDown');press('ArrowDown');
        assert.equal(field.getAttribute('aria-activedescendant'),popup.children[3].id);
        assert.equal(popup.scrollTop,40); assert.deepEqual(changes,[]); assert.equal(f.document.activeElement,field);
        assert.equal(press('Enter').prevented,true);
        assert.deepEqual(changes, folder==='chips'?[['four']]:['four']);
        assert.deepEqual(legacy,folder==='chips'?[]:['four']);
        if(folder==='chips') {assert.equal(popup.getAttribute('aria-multiselectable'),'true'); assert.equal(popup.children[3].getAttribute('aria-selected'),'true'); press('Escape');}
        assert.equal(c[popupField],null); assert.equal(field.getAttribute('aria-expanded'),'false'); assert.equal(field.getAttribute('aria-controls'),null); assert.equal(field.getAttribute('aria-activedescendant'),null);
    });
}

test('Dropdown distinguishes duplicate labels and controlled requests from committed selection',t=>{
    const {c,press,changes,field,renderField}=fixture(t,'dropdown','EUIDropdown');
    const first={id:1,label:'Same'}, second={id:2,label:'Same'};c.data=[first,second];c.displayField='label';c.value=first;c.componentWillLoad();
    press('ArrowUp');const popup=c.dropdownEl;assert.deepEqual(popup.children.map(n=>n.getAttribute('aria-selected')),['true','false']);
    assert.equal(field.getAttribute('aria-activedescendant'),popup.children[1].id);assert.deepEqual(changes,[]);
    press('Enter');assert.deepEqual(changes,[second]);assert.equal(c.selectedItem,first);assert.equal(c.query,'Same');assert.equal(renderField()['aria-expanded'],'false');
    c.value=second;c.selectionChanged();press('ArrowDown');assert.deepEqual(c.dropdownEl.children.map(n=>n.getAttribute('aria-selected')),['false','true']);
});

test('Autocomplete supersedes old results, preserves pending keyboard intent and cancels on Escape or Tab',async t=>{
    const {c,press,field,changes}=fixture(t,'autocomplete','EUIAutoComplete');const finish=[];c.fetchSuggestions=()=>new Promise(resolve=>finish.push(resolve));c.componentWillLoad();
    const first=c.onInput({target:{value:'old'}});assert.equal(c.fetching,true);press('ArrowUp');
    const latest=c.onInput({target:{value:'new'}});press('ArrowUp');finish[0](['obsolete']);await first;assert.equal(c.dropdownEl,null);
    finish[1](['first','last']);await latest;assert.equal(field.getAttribute('aria-activedescendant'),c.dropdownEl.children[1].id);
    const pending=c.onInput({target:{value:'cancel'}});assert.equal(c.dropdownEl,null);assert.equal(field.getAttribute('aria-activedescendant'),null);
    const esc=press('Escape');assert.equal(esc.prevented,true);assert.equal(esc.stopped,true);finish[2](['late']);await pending;assert.equal(c.dropdownEl,null);
    press('ArrowDown');const tab=press('Tab',{shiftKey:true});assert.equal(tab.prevented,false);finish[3](['late again']);await Promise.resolve();assert.equal(c.dropdownEl,null);assert.deepEqual(changes,[]);
});

test('Text editing, composition, locks and closed Enter are not hijacked; result status is localized',t=>{
    const {c,press,changes,renderField}=fixture(t,'dropdown','EUIDropdown');c.data=['one'];c.componentWillLoad();
    for(const [name,extra] of [['Enter',{}],['Home',{}],['End',{}],['ArrowLeft',{}],['ArrowDown',{isComposing:true}],['ArrowDown',{keyCode:229}],['ArrowDown',{ctrlKey:true}],['ArrowDown',{shiftKey:true}]])assert.equal(press(name,extra).prevented,false);
    assert.equal(c.dropdownEl,null);c.readonly=true;assert.equal(press('ArrowDown').prevented,false);c.readonly=false;c.data=[];press('ArrowDown');
    const status=()=>nodes(c.render(),withClass('selection-status'))[0];assert.equal(status().props.role,'status');assert.equal(status().children[0],'No options found');
    c.loading=true;assert.equal(status().children[0],'Loading options');c.hostEl.closest=()=>({getAttribute:()=> 'fa-IR'});assert.equal(status().children[0],'در حال بارگذاری گزینه‌ها');
    c.loading=false;c.nativeAttrs={'aria-label':'Consumer label','role':'textbox','aria-controls':'wrong'};
    assert.equal(renderField().role,'combobox');assert.equal(renderField()['aria-controls'],undefined);assert.deepEqual(changes,[]);
});

test('Chips counter owns a separate named group, deletion focuses the next action and final deletion returns to field',t=>{
    const {c,field,counter,document,changes}=fixture(t,'chips','EUIChips');c.defaultValue=['one','two','three'];c.componentWillLoad();
    const counterProps=()=>nodes(c.render(),withClass('counter'))[0].props;
    assert.equal(counterProps().role,'button');assert.equal(counterProps()['aria-expanded'],'false');assert.equal(counterProps()['aria-label'],'Selected items (3)');
    counter.focus();counterProps().onKeyDown(key(counter,'Enter'));const popup=c.chipsMenuEl;assert.equal(popup.getAttribute('role'),'group');assert.ok(c.menuActions().every(icon=>icon.type==='solid'&&icon.name==='x-mark'));assert.equal(counterProps()['aria-controls'],popup.id);
    assert.ok(popup.classList.contains(resourceScenarios.find(s=>s.name==='chips-menu').popup.slice(1)));
    const actions=c.menuActions();assert.deepEqual(actions.map(x=>x.getAttribute('aria-label')),['Remove one','Remove two','Remove three']);
    actions[0].focus();actions[0].click();assert.deepEqual(c.selectedChips,['two','three']);assert.equal(document.activeElement,actions[1]);assert.deepEqual(changes,[['two','three']]);
    c.handleSelectedMenuKey(key(actions[1],'Escape'));assert.equal(c.chipsMenuEl,null);assert.equal(document.activeElement,counter);
    c.openCloseChipsMenu();let remaining=c.menuActions();remaining[0].focus();remaining[0].click();remaining[1].click();assert.equal(c.chipsMenuEl,null);assert.equal(document.activeElement,field);assert.deepEqual(changes,[['two','three'],['three'],[]]);
});

test('Chips readonly selected items remain inspectable; controlled removal waits for parent acceptance',t=>{
    const {c,counter,document,changes}=fixture(t,'chips','EUIChips');c.value=['one','two'];c.componentWillLoad();c.readonly=true;c.openCloseChipsMenu();assert.ok(c.chipsMenuEl);assert.deepEqual(c.menuActions(),[]);c.close();
    c.readonly=false;c.openCloseChipsMenu();const first=c.menuActions()[0];first.focus();first.click();assert.deepEqual(c.selectedChips,['one','two']);assert.deepEqual(changes,[['two']]);assert.equal(document.activeElement,first);
    c.value=['two'];c.selectionChanged();assert.equal(c.chipsMenuEl,null);assert.equal(document.activeElement,counter);assert.deepEqual(c.selectedChips,['two']);
});

test('Multiple instances use distinct listbox IDs and closing on outside focus clears references',async t=>{
    const f=fixture(t,'dropdown','EUIDropdown');f.c.data=['one'];f.c.componentWillLoad();f.press('ArrowDown');const a=f.c.dropdownEl.id;
    const second=component('dropdown','EUIDropdown');const field=new f.Element('input');second.hostEl.querySelector=s=>s==='eui-input input'?field:null;second.data=['two'];second.componentWillLoad();second.handleSelectionKey(key(field,'ArrowDown'));
    assert.notEqual(second.dropdownEl.id,a);f.c.handleOutsideFocus({composedPath:()=>[field]});assert.equal(f.c.dropdownEl,null);assert.equal(f.field.getAttribute('aria-controls'),null);await second.close();
});

// EUI-7.02: exercise the authored native-event wiring, not a compiled Stencil app.
for (const [folder,name,popupField] of types) {
    test(`${folder}: composition defers query work and commits once, even with trailing native input`, async t=>{
        const {c,field,press,changes}=fixture(t,folder,name);
        c.data=['سلام','other']; const requests=[]; c.fetchSuggestions=async q=>{requests.push(q);return c.data;};
        c.componentWillLoad(); field.focus();
        const props=()=>nodes(c.render(),n=>n.tag==='eui-input')[0].props;
        assert.equal(props()['data-eui-search-editor'],'true');
        props().onCompositionstart({target:field});
        field.value='س'; await props().onInput({target:field,isComposing:true});
        field.value='سلام'; await props().onInput({target:field,isComposing:false});
        assert.equal(c.query,'');assert.equal(c[popupField],null);assert.deepEqual(requests,[]);
        assert.equal(press('ArrowDown').prevented,false);assert.equal(press('Enter').prevented,false);
        props().onCompositionend({target:field});await Promise.resolve();
        const popup=c[popupField];assert.ok(popup);const firstRow=popup.children[0];
        await props().onInput({target:field,isComposing:false});
        assert.equal(c.query,'سلام');assert.equal(c[popupField],popup);assert.equal(popup.children[0],firstRow);
        if(folder==='autocomplete')assert.deepEqual(requests,['سلام']);
        assert.deepEqual(changes,[]);
    });
    test(`${folder}: close and external data/provider changes invalidate draft and old rows without changing accepted value`,async t=>{
        const {c,field,changes}=fixture(t,folder,name);
        c.data=['one','two'];c.fetchSuggestions=async()=>c.data;
        if(folder==='chips')c.value=['accepted'];else c.value='accepted';
        c.componentWillLoad();await c.open();const old=c[popupField].children[0];
        c.data=['new']; if(folder==='autocomplete'){c.fetchSuggestions=async()=>c.data;c.providerChanged();}else c.optionsChanged();
        assert.equal(c[popupField],null);old.click();assert.deepEqual(changes,[]);
        c.startSearchComposition();field.value='unfinished';await c.onInput({target:field,isComposing:true});
        await c.close();field.value='late';c.finishSearchComposition({target:field});await Promise.resolve();
        assert.equal(c[popupField],null);assert.deepEqual(changes,[]);
        assert.deepEqual(folder==='chips'?c.selectedChips:c.selectedItem,c.value);
        assert.equal(field.value,c.query);
        // A canceled native session must not lock a later focus session.
        c.startSearchComposition();await c.close();c.searchFocusChanged({target:field});
        field.value='new';await c.onInput({target:field});assert.equal(c.query,'new');assert.ok(c[popupField]);
    });
    test(`${folder}: malformed option arrays exclude nullish holes, retain falsy values and distinct equal-label records`,async t=>{
        const {c,changes}=fixture(t,folder,name);
        const first={name:'same',id:1},second={name:'same',id:2};
        const malformed=Object.create(null);Object.defineProperty(malformed,'name',{get(){throw Error('invalid getter');}});
        c.displayField='name';c.data=[null,undefined,,false,0,'',first,first,second,malformed];c.fetchSuggestions=async()=>c.data;c.componentWillLoad();
        await c.open();assert.equal(c[popupField].children.length,6);assert.deepEqual(c[popupField].children.map(n=>n.textContent),['false','0','','same','same','Item']);
        assert.deepEqual(changes,[]);await c.close();c.data=null;c.fetchSuggestions=async()=>null;await c.open();assert.equal(c[popupField],null);
    });
}

test('Autocomplete: replacing provider invalidates pending success and rejection without clearing a newer result',async t=>{
    const {c}=fixture(t,'autocomplete','EUIAutoComplete');const finish=[];
    c.fetchSuggestions=()=>new Promise((resolve,reject)=>finish.push({resolve,reject}));c.componentWillLoad();
    const old=c.onInput({target:{value:'old'}});c.fetchSuggestions=async()=>['new'];c.providerChanged();
    await c.onInput({target:{value:'new'}});const popup=c.dropdownEl;assert.equal(popup.children[0].textContent,'new');
    finish[0].reject(new Error('obsolete'));await old;assert.equal(c.dropdownEl,popup);assert.equal(c.fetching,false);
    c.fetchSuggestions=()=>new Promise((resolve,reject)=>finish.push({resolve,reject}));c.providerChanged();
    const pending=c.onInput({target:{value:'another'}});c.disconnectedCallback();c.hostEl.isConnected=false;
    finish[1].resolve(['late']);await pending;assert.equal(c.dropdownEl,null);assert.deepEqual(c.suggestions,[]);
});

test('Autocomplete: synchronous throws, rejected promises and invalid result shapes recover on next request',async t=>{
    const {c}=fixture(t,'autocomplete','EUIAutoComplete');c.componentWillLoad();
    const original=console.error;console.error=()=>{};t.after(()=>{console.error=original;});
    for(const provider of [()=>{throw Error('sync');},async()=>{throw Error('async');},async()=>({wrong:true})]){
        c.fetchSuggestions=provider;c.providerChanged();await c.onInput({target:{value:'test'}});
        assert.equal(c.fetching,false);assert.equal(c.resultCount,0);assert.equal(c.dropdownEl,null);
    }
    c.fetchSuggestions=async()=>['ok'];c.providerChanged();await c.onInput({target:{value:'ok'}});assert.ok(c.dropdownEl);
});

test('Dropdown and Chips search primitives, nested values beyond the label cap, and fallback labels',async t=>{
    const {c}=fixture(t,'dropdown','EUIDropdown');
    const nested={rows:[{name:'a'},{name:'b'},{name:'c'},{name:'needle'}]};
    c.data=[false,0,'text',nested,{name:'Fallback'}];c.displayField='rows.name';c.componentWillLoad();
    for(const [query,result] of [['false',[false]],['0',[0]],['NEEDLE',[nested]],['fallback',[c.data[4]]]]){
        await c.onInput({target:{value:query}});assert.deepEqual(c.suggestions,result);
    }
    const stale=c.dropdownEl.children[0];await c.onInput({target:{value:'needle'}});stale.click();assert.equal(c.selectedItem,null);
});

test('Chips structural toggles handle cycles, date values, arrays and non-plain objects without conflating them',t=>{
    const {c,changes}=fixture(t,'chips','EUIChips');
    const a={label:'cycle'},b={label:'cycle'};a.self=a;b.self=b;
    const date1=new Date(2024,0,1),date2=new Date(2024,0,2),map=new Map();
    c.defaultValue=[a,date1,[],map];c.componentWillLoad();
    c.data=[b,date2,{},new Map()];c.openCloseDropDownMenu();const rows=c.chipsEl.children;
    assert.deepEqual(rows.map(row=>row.getAttribute('aria-selected')),['true','false','false','false']);
    rows[0].click();assert.deepEqual(c.selectedChips,[date1,[],map]);
    rows[1].click();assert.equal(c.selectedChips.at(-1),date2);
    rows[2].click();assert.deepEqual(c.selectedChips.at(-1),{});assert.equal(changes.length,3);
});

for (const [folder,name,popupField] of types) {
    test(`${folder}: 50 popup lifetimes release rows and invalidate obsolete actions`, async t => {
        const {c,field,document,changes}=fixture(t,folder,name);
        c.data=['one','two']; c.fetchSuggestions=async()=>['one','two']; c.componentWillLoad();
        for(let i=0;i<50;i++) {
            c.hostEl.isConnected=true;
            await c.open();
            const popup=c[popupField]; assert.ok(popup,`cycle ${i}`);
            const scenario=resourceScenarios.find(s=>s.name===(folder==='chips'?'chips-suggestions':folder));
            assert.ok(popup.classList.contains(scenario.popup.slice(1)),`${scenario.name}: resource diagnostic selector`);
            const oldRow=popup.children[0];
            const scope=folder==='chips'?c.suggestionsScope:c.positionScope;
            const signal=scope.signal;
            if(i%2===0) await c.close();
            else {c.hostEl.isConnected=false;c.disconnectedCallback();}
            assert.equal(signal.aborted,true);
            assert.equal(c[popupField],null);assert.equal(document.body.children.length,0);
            assert.equal(c.navigation.field,undefined);assert.equal(c.navigation.popup,undefined);
            assert.deepEqual(c.navigation.options,[]);
            assert.equal(field.getAttribute('aria-controls'),null);
            oldRow.click();assert.deepEqual(changes,[]);
        }
    });
}
