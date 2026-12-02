import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from './helpers/component-source.mjs';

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
        appendChild(e) { this.children.push(e); e.parentElement = this; return e; }
        set innerHTML(v) { assert.equal(v,''); this.children = []; }
        remove() { this.isConnected=false; if (this.parentElement) this.parentElement.children=this.parentElement.children.filter(e=>e!==this); }
        contains(e) { return e===this || this.children.some(c=>c.contains(e)); }
        focus() { document.activeElement=this; }
        matches() { return false; }
        click() { this.onclick?.(); this.dispatchEvent(new Event('click')); }
        getBoundingClientRect() { const top=this.tag==='li'?this.parentElement.children.indexOf(this)*20-this.parentElement.scrollTop:0; return { top,bottom:top+(this.tag==='li'?20:40) }; }
        querySelectorAll() { return this.children.filter(c=>!c.hidden).flatMap(c=>c.tag==='eui-icon'&&c.getAttribute('role')==='button'?[c]:c.querySelectorAll()); }
    }
    document.body = new Element('body'); document.createElement = tag => new Element(tag); globalThis.document=document;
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
        const popup=c[popupField]; assert.ok(popup); assert.equal(popup.getAttribute('role'),'listbox'); assert.equal(popup.tabIndex,-1);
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
    counter.focus();counterProps().onKeyDown(key(counter,'Enter'));const popup=c.chipsMenuEl;assert.equal(popup.getAttribute('role'),'group');assert.equal(counterProps()['aria-controls'],popup.id);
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
