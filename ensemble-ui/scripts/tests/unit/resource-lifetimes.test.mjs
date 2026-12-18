import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { component, evaluateSource, root } from '../helpers/component-source.mjs';
const helper = name => evaluateSource(resolve(root,'packages/core/utils/helpers',name+'.ts'), id=>{throw new Error(id);});
const {TextComposition}=helper('textEditing');
const {CleanupScope}=helper('lifecycle');
const {NativeResetBridge}=helper('nativeForms');

test('IME releases obsolete accepted text at finish and clear without changing trailing-event suppression',()=>{
    const c=new TextComposition(),large='old text '.repeat(100000);
    c.start(large);assert.equal(c.accepted,large);assert.equal(c.finish('new'),true);
    assert.equal(c.accepted,'');assert.equal(c.input('new',false,'new'),'ignore');
    assert.equal(c.input('new',false,'new'),'commit');
    c.start(large);c.supersede('parent');assert.equal(c.drafting,false);assert.equal(c.finish('stale'),false);
    assert.equal(c.accepted,'');assert.equal(c.input('stale',false,'parent'),'ignore');
    c.start(large);c.clear();assert.equal(c.accepted,'');assert.equal(c.trailing,undefined);assert.equal(c.pending,false);
});

test('100 CleanupScope lifetimes retain no registered disposers and abort every listener',()=>{
    const scope=new CleanupScope(),target=new EventTarget();let events=0,disposed=0;
    for(let i=0;i<100;i++) {
        const signal=scope.reset();target.addEventListener('tick',()=>events++,{signal});
        scope.add(()=>disposed++,signal);target.dispatchEvent(new Event('tick'));
        scope.clear();scope.clear();target.dispatchEvent(new Event('tick'));
        assert.equal(events,i+1);assert.equal(disposed,i+1);assert.equal(scope.cleanups.length,0);assert.equal(scope.controller,undefined);
    }
});

test('50 native reset bridge lifetimes detach root listener and release field and callback',async()=>{
    const bridge=new NativeResetBridge(),form={},listeners=new Set();let count=0;
    const root={addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)};
    for(let i=0;i<50;i++) {
        const field={getRootNode:()=>root,form,isConnected:true};
        bridge.sync(field,()=>count++);bridge.sync(field,()=>count++);assert.equal(listeners.size,1);
        for(const fn of listeners)fn({target:form,defaultPrevented:false});await Promise.resolve();assert.equal(count,i+1);
        for(const fn of listeners)fn({target:form,defaultPrevented:false});bridge.clear();await Promise.resolve();
        assert.equal(count,i+1);assert.equal(listeners.size,0);assert.equal(bridge.field,undefined);assert.equal(bridge.reset,undefined);
    }
});

test('50 Calendar Day and Week connections dispose geometry observers and ignore old callbacks',()=>{
    for(const kind of ['day','week']) {
        const c=component(`calendars/eui-calendar-body/eui-calendar-${kind}`,`EUI${kind[0].toUpperCase()+kind.slice(1)}View`);
        const doc=new EventTarget(),hour={},card={getBoundingClientRect:()=>({height:200})};let height=60,active=0,old;
        doc.defaultView={getComputedStyle:()=>({height:String(height)+'px'}),ResizeObserver:class {
            constructor(callback){this.callback=callback;this.active=false;old=callback;}
            observe(){if(!this.active){this.active=true;active++;}}
            disconnect(){if(this.active){this.active=false;active--;}}
        }};
        c.hostEl.ownerDocument=doc;c.hostEl.querySelector=selector=>selector==='.day-time'?hour:selector==='.month-card-container'?card:null;
        for(let i=0;i<50;i++) {
            c.hostEl.isConnected=true;height=60+i;
            if(i===0)c.componentDidLoad();else c.connectedCallback();
            assert.equal(active,1);assert.equal(c.pxPerHour,height);
            const stale=old;c.hostEl.isConnected=false;c.disconnectedCallback();assert.equal(active,0);
            height=999;doc.dispatchEvent(new Event('eui:theme-change'));stale();assert.equal(c.pxPerHour,60+i);
        }
    }
});
