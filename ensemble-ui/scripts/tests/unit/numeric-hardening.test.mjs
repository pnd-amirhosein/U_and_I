import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';

function slider(direction='ltr', controlled=false) {
    const c=component('slider','EUISlider');
    const bar=new EventTarget(), view=new EventTarget();
    let rect={left:20,width:100}, captured=null;
    Object.assign(bar,{isConnected:true,focus(){},getBoundingClientRect:()=>rect,
        setPointerCapture:id=>{captured=id;},hasPointerCapture:id=>captured===id,releasePointerCapture:()=>{captured=null;},
        ownerDocument:{defaultView:view}});
    view.getComputedStyle=()=>({direction});
    c.hostEl.ownerDocument={defaultView:view,documentElement:{lang:"en"}};c.hostEl.querySelector=()=>bar;
    const legacy=[],values=[];
    c.change={emit:v=>legacy.push(v)};c.valueChange={emit:v=>values.push(v)};
    c.value=.25;c.valueMode=controlled?'controlled':'uncontrolled';c.componentWillLoad();
    const event=(type,attrs={})=>Object.assign(new Event(type),{pointerId:1,isPrimary:true,button:0,buttons:1,pointerType:'mouse',clientX:45},attrs);
    const down=attrs=>nodes(c.render(),withClass('sld'))[0].props.onPointerDown(event('pointerdown',attrs));
    const send=(type,attrs)=>view.dispatchEvent(event(type,attrs));
    const key=key=>nodes(c.render(),withClass('sld'))[0].props.onKeyDown({key,currentTarget:bar,preventDefault(){}});
    return {c,bar,view,legacy,values,down,send,key,event,rect:r=>{rect=r;},capture:()=>captured};
}

function knob() {
    const c=component('knob','EUIKnob');let id=0, reduced=false;
    const pending=new Map(), canceled=[];
    const view={matchMedia:()=>({matches:reduced}),requestAnimationFrame:cb=>{pending.set(++id,cb);return id;},cancelAnimationFrame:id=>{canceled.push(id);pending.delete(id);}};
    c.hostEl.ownerDocument={defaultView:view,documentElement:{lang:"en"}};
    c.progressPath={style:{},getTotalLength:()=>100};c.value=25;c.componentDidLoad();
    const tick=()=>{const frames=[...pending];pending.clear();for(const [,cb] of frames)cb();};
    const text=()=>nodes(c.render(),withClass('value'))[0].children[0];
    return {c,pending,canceled,tick,text,reduce:v=>{reduced=v;}};
}

test('Slider ignores non-primary and secondary-button pointer starts without focusing or changing value',()=>{
    const f=slider();let focused=0;f.bar.focus=()=>focused++;
    f.down({button:2});f.down({button:1});f.down({isPrimary:false});f.down({clientX:NaN});
    assert.equal(focused,0);assert.deepEqual(f.legacy,[]);assert.equal(f.c.dragging,false);
});
test('Slider owns only one pointer; other pointer moves and releases do not change the active drag',()=>{
    const f=slider();f.down({clientX:40});assert.equal(f.capture(),1);
    f.down({pointerId:2,clientX:100});f.send('pointermove',{pointerId:2,clientX:100});f.send('pointerup',{pointerId:2});
    assert.deepEqual(f.values,[.2]);assert.equal(f.c.dragging,true);
    f.send('pointermove',{clientX:90});f.send('pointerup',{});f.send('pointermove',{clientX:120});
    assert.deepEqual(f.values,[.2,.7]);assert.equal(f.capture(),null);assert.equal(f.c.dragging,false);
});
test('Slider cancellation, capture loss, blur and lost mouse buttons terminate the drag lifetime',()=>{
    for(const end of ['pointercancel','lostpointercapture','blur','lostbuttons']){
        const f=slider();f.down({clientX:40});const signal=f.c.dragScope.signal;
        if(end==='lostpointercapture')f.bar.dispatchEvent(f.event(end));
        else if(end==='lostbuttons')f.send('pointermove',{buttons:0,clientX:100});
        else f.send(end,{});
        assert.equal(signal.aborted,true,end);assert.equal(f.capture(),null,end);
        f.send('pointermove',{clientX:110});assert.deepEqual(f.values,[.2],end);
    }
});
test('Slider touch and pen follow RTL geometry while controlled values stay parent-owned',()=>{
    for(const pointerType of ['touch','pen']){
        const f=slider('rtl',true);f.down({pointerType,clientX:45});f.send('pointermove',{pointerType,clientX:120});f.send('pointerup',{pointerType});
        assert.deepEqual(f.values,[.75,0]);assert.equal(f.c.value_state,.25);assert.equal(f.c.dragging,false);
    }
});
test('Slider focus reentrancy, reset, lock and disconnect prevent further pointer updates',()=>{
    const f=slider();f.bar.focus=()=>{f.c.disabled=true;};f.down({clientX:40});assert.equal(f.c.dragging,false);assert.deepEqual(f.values,[]);
    f.bar.focus=()=>{};f.c.disabled=false;
    for(const stop of [()=>f.c.formResetCallback(),()=>{f.c.readonly=true;f.c.interactionChanged();},()=>f.c.disconnectedCallback()]){
        f.c.readonly=false;f.down({clientX:40});const signal=f.c.dragScope.signal;stop();assert.equal(signal.aborted,true);
        const count=f.legacy.length;f.send('pointermove',{clientX:100});assert.equal(f.legacy.length,count);
    }
});
test('Slider ignores malformed geometry, clamps extreme finite coordinates and remains silent when detached',()=>{
    const f=slider();for(const rect of [{left:NaN,width:100},{left:0,width:0},{left:0,width:-1},{left:0,width:Infinity}]){
        f.rect(rect);f.down({clientX:80});f.c.updateValueFromEvent({clientX:80});assert.equal(f.c.dragging,false);
    }
    assert.deepEqual(f.legacy,[]);f.rect({left:-Number.MAX_VALUE,width:100});f.c.updateValueFromEvent({clientX:Number.MAX_VALUE});assert.deepEqual(f.values,[1]);
    f.c.hostEl.isConnected=false;f.c.updateValueFromEvent({clientX:0});assert.deepEqual(f.values,[1]);
});
test('Slider keyboard steps are exact hundredths from its published rounded value',()=>{
    const f=slider();f.c.value=.145;f.c.syncValue();const prior=Number((.145).toFixed(2));f.key('ArrowUp');assert.equal(f.values[0],(Math.round(prior*100)+1)/100);
    f.key('Home');for(let i=0;i<100;i++)f.key('ArrowUp');assert.equal(f.c.value_state,1);assert.equal(new Set(f.values.slice(-100)).size,100);
    for(let i=0;i<10;i++)f.key('PageDown');assert.equal(f.c.value_state,0);
});
test('Knob clamps its text and ARIA to the same domain and uses safe fallback for malformed ranges',()=>{
    const f=knob();f.c.min=-10;f.c.max=10;f.c.isPercent=true;
    for(const [v,expected] of [[20,10],[-20,-10],[NaN,-10],[Infinity,-10],[.3,.3]]){
        f.c.value=v;assert.equal(f.c.render().props['aria-valuenow'],expected);assert.equal(f.text(),`${expected}%`);
    }
    for(const [min,max] of [[2,2],[5,1],[NaN,10],[-Number.MAX_VALUE,Number.MAX_VALUE]]){
        f.c.min=min;f.c.max=max;assert.equal(f.text(),'0%');assert.equal(f.c.render().props['aria-valuenow'],0);
    }
});
test('Knob rapidly retargets from the current arc and obsolete callbacks cannot overwrite a newer animation',()=>{
    const f=knob();f.c.value=100;f.c.onValueChanged();const stale=[...f.pending.values()][0];
    const old=f.c.currentPercent;f.c.value=0;f.c.onValueChanged();assert.ok(f.c.currentPercent<old);const next=f.c.currentPercent;
    stale();assert.equal(f.c.currentPercent,next);assert.equal(f.pending.size,1);assert.equal(f.canceled.length,1);
    for(let i=0;i<100&&f.pending.size;i++)f.tick();assert.equal(f.c.currentPercent,0);assert.equal(f.pending.size,0);assert.equal(f.c.progressPath.style.strokeOpacity,'0');
});
test('Knob cancels queued frames on disconnect and snaps to latest value on reconnect',()=>{
    const f=knob();f.c.value=90;f.c.onValueChanged();const stale=[...f.pending.values()][0];
    f.c.hostEl.isConnected=false;f.c.disconnectedCallback();f.c.value=60;f.c.onValueChanged();assert.equal(f.pending.size,0);
    f.c.hostEl.isConnected=true;f.c.connectedCallback();assert.equal(f.c.currentPercent,.6);stale();assert.equal(f.c.currentPercent,.6);assert.equal(f.pending.size,0);
});
test('Knob retries invalid or throwing path geometry and safely reinitializes replacement paths',()=>{
    const f=knob();f.c.value=75;f.c.onValueChanged();const stale=[...f.pending.values()][0];
    let length=NaN;const p={style:{},getTotalLength:()=>{if(length===null)throw Error('not ready');return length;}};f.c.progressPath=p;
    for(const invalid of [NaN,Infinity,-1,0,null]){length=invalid;f.c.componentDidRender();assert.equal(p.style.strokeOpacity,'0');assert.equal(f.pending.size,0);}
    length=200;f.c.componentDidRender();assert.equal(p.style.strokeDasharray,'150 200');assert.equal(p.style.strokeOpacity,'');stale();assert.equal(p.style.strokeDasharray,'150 200');
});
test('Knob settles when motion preference changes or an animation scheduler is unavailable',()=>{
    const f=knob();f.c.value=80;f.c.onValueChanged();f.reduce(true);f.tick();assert.equal(f.c.currentPercent,.8);assert.equal(f.pending.size,0);
    f.c.hostEl.ownerDocument.defaultView=undefined;f.c.value=10;f.c.onValueChanged();assert.equal(f.c.currentPercent,.1);
});
test('Progressbar shares finite percentage between visual width and accessible state across rapid updates',()=>{
    const c=component('progress-bar','EUIProgressbar');
    for(const [v,p] of [[.29,29],[.57,57],[1.5,100],[-1,0],[NaN,0],[Infinity,0],[.123456,12.3456],[0,0],[1,100]]){
        c.value=v;const rendered=c.render();assert.equal(rendered.props['aria-valuenow'],p);assert.equal(nodes(rendered,withClass('prg--value'))[0].props.style.width,`${p}%`);
    }
});
test('Progressbar preserves size variants and falls back to medium for invalid runtime sizes',()=>{
    const c=component('progress-bar','EUIProgressbar');for(const size of ['sm','md','lg',null,'invalid']){
        c.size=size;assert.ok(nodes(c.render(),withClass(`prg--${['sm','lg'].includes(size)?size:'md'}`)).length);
    }
});

// Focus must not scroll the page away from the physical pointer coordinates.
test('Slider focuses without scrolling and rejects a track replaced by a focus listener',()=>{
    const f=slider();let options;
    f.bar.focus=arg=>{options=arg;};f.down({clientX:60});
    assert.deepEqual(options,{preventScroll:true});assert.deepEqual(f.values,[.4]);
    f.send('pointerup',{});
    f.bar.focus=()=>{f.c.hostEl.querySelector=()=>({...f.bar,isConnected:true});};
    f.down({clientX:95});assert.equal(f.c.dragging,false);assert.deepEqual(f.values,[.4]);
});
