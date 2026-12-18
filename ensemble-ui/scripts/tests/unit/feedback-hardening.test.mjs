import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';

const panel = c => nodes(c.render(), withClass('snck'))[0].props;
function notice() {
    const c = component('snackbar', 'EUISnackbar');
    c.hostEl.contains = () => false;
    c.open = true;
    c.awakeTime = 100;
    const hits = [];
    c.dismissing = {emit: () => hits.push('dismiss')};
    return {c, hits};
}
function picker() {
    const c = component('color-picker', 'EUIColorPicker');
    c.defaultValue = '#ABC';
    c.componentWillLoad();
    return c;
}
function deferred() {
    let resolve, reject;
    const promise = new Promise((ok, fail) => {resolve = ok; reject = fail;});
    return {promise, resolve, reject};
}
function clipboard(c, writeText) {
    c.hostEl.ownerDocument = {defaultView:{navigator:{clipboard:{writeText}}}};
}
function dragFixture() {
    const c = picker();
    const listeners = new Map();
    const view = {addEventListener:(type,fn) => listeners.set(type,fn)};
    const doc = {defaultView:view,addEventListener:(type,fn) => listeners.set(type,fn)};
    const area = {isConnected:true,ownerDocument:doc,style:{},setAttribute(){},getBoundingClientRect:()=>({left:10,top:20,width:100,height:100})};
    c.colorAreaEl = area; c.hueEl = area;
    const mouse = (x=60,y=70,button=0) => ({clientX:x,clientY:y,button});
    return {c, listeners, area, mouse};
}

test('Snackbar ignores a previously queued timeout after close and reopen', t => {
    const {c,hits} = notice(); const callbacks = [];
    t.mock.method(globalThis,'setTimeout',(fn,delay)=>{callbacks.push({fn,delay}); return callbacks.length;});
    t.mock.method(globalThis,'clearTimeout',()=>{});
    c.componentWillLoad(); c.open=false; c.handleOpen(false); c.open=true; c.handleOpen(true);
    callbacks[0].fn(); assert.deepEqual(hits,[]); assert.equal(c.timeoutId,2);
    callbacks[1].fn(); callbacks[1].fn(); assert.deepEqual(hits,['dismiss']);
});

test('Snackbar oversized and nonfinite durations cannot cause instant dismissal', t => {
    const {c} = notice(); const timer = t.mock.method(globalThis,'setTimeout',()=>1);
    t.mock.method(globalThis,'clearTimeout',()=>{});
    c.awakeTime=Number.MAX_SAFE_INTEGER; c.componentWillLoad();
    assert.equal(timer.mock.calls[0].arguments[1],2_147_483_647);
    for (const invalid of [Infinity,NaN,-1,0]) {c.awakeTime=invalid;c.timingChanged();assert.equal(c.timeoutId,undefined);}
    assert.equal(timer.mock.callCount(),1);
});

test('Snackbar duration changes restart only an unpaused, undismissed lifetime', t => {
    t.mock.timers.enable({apis:['setTimeout']}); const {c,hits} = notice();
    c.componentWillLoad(); t.mock.timers.tick(80); c.awakeTime=200; c.timingChanged();
    t.mock.timers.tick(199); assert.equal(hits.length,0); t.mock.timers.tick(1); assert.equal(hits.length,1);
    c.awakeTime=20;c.timingChanged();t.mock.timers.tick(100);assert.equal(hits.length,1);
    c.open=false;c.handleOpen(false);panel(c).onMouseEnter();c.open=true;c.handleOpen(true);
    t.mock.timers.tick(20);assert.equal(hits.length,2);
});

test('Snackbar disconnect invalidates queued callbacks without affecting reopened lifetime',t=>{
    const {c,hits}=notice();const callbacks=[];
    t.mock.method(globalThis,'setTimeout',fn=>{callbacks.push(fn);return callbacks.length;});t.mock.method(globalThis,'clearTimeout',()=>{});
    c.componentWillLoad();c.hostEl.isConnected=false;c.disconnectedCallback();c.hostEl.isConnected=true;c.connectedCallback();
    callbacks[0]();assert.equal(hits.length,0);callbacks[1]();assert.equal(hits.length,1);
});

test('Feedback panels use safe visual variants and Dialogue uses a nonempty accessible name',()=>{
    const {c}=notice();c.variant='__proto__';c.dismiss=true;c.componentDidLoad();
    assert.equal(panel(c).class['snck--info'],true);assert.equal(nodes(c.render(),n=>n.tag==='eui-button')[0].props.variant,'info');
    const d=component('dialogue','EUIDialogue');d.variant='__proto__';d.headerMessage='  ';
    const tree=d.render(), group=nodes(tree,withClass('dlg'))[0];
    assert.equal(group.props.class['dlg--primary'],true);assert.equal(group.props['aria-label'],'Message');assert.equal(group.props['aria-labelledby'],undefined);
    assert.equal(nodes(tree,n=>n.tag==='slot').length,2);
    d.nativeAttrs={'aria-label':'Custom'};assert.equal(nodes(d.render(),withClass('dlg'))[0].props['aria-label'],'Custom');
});

test('Color Picker rejects malformed hex conversion without poisoning accepted state',()=>{
    const c=picker();for(const invalid of ['#GGGGGG','#12','#abcd','123456',null])assert.equal(c.hexToHsv(invalid),null);
    c.hex='#GGGGGG';c.changed={emit:()=>assert.fail('malformed value emitted')};c.confirmColor();assert.equal(c.previousHex,'#AABBCC');
});

test('Color Picker disposes old editor before consumer callbacks can reopen it',()=>{
    const c=picker();const old={remove(){this.removed=true;}};const replacement={remove(){assert.fail('replacement was removed');}};
    c.popupEl=old;c.hex='#123456';const calls=[];const signal=c.popupScope.reset();
    c.changed={emit:v=>{assert.equal(old.removed,true);assert.equal(signal.aborted,true);assert.equal(c.popupEl,null);calls.push(['legacy',v]);c.popupEl=replacement;}};
    c.valueChange={emit:v=>calls.push(['canonical',v])};c.confirmColor();
    assert.equal(c.popupEl,replacement);assert.equal(c.previousHex,'#123456');assert.deepEqual(calls,[['legacy','#123456'],['canonical','#123456']]);
});

test('Color Picker clipboard success appears only after a successful write',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const c=picker(), pending=deferred();const written=[];
    clipboard(c,v=>{written.push(v);return pending.promise;});const work=c.copyToClipboard();assert.equal(c.copyClicked,false);
    pending.resolve();await work;assert.deepEqual(written,['#AABBCC']);assert.equal(c.copyClicked,true);
    t.mock.timers.tick(699);assert.equal(c.copyClicked,true);t.mock.timers.tick(1);assert.equal(c.copyClicked,false);
    c.copyScope.clear();
});

test('Color Picker clipboard rejection and unavailable clipboard never show success',async t=>{
    const c=picker();const log=t.mock.method(console,'error',()=>{});
    clipboard(c,async()=>{throw new Error('denied');});await c.copyToClipboard();assert.equal(c.copyClicked,false);
    c.hostEl.ownerDocument.defaultView.navigator={};await c.copyToClipboard();assert.equal(c.copyClicked,false);assert.equal(log.mock.callCount(),2);
});

test('Color Picker obsolete clipboard writes cannot replace current feedback',async t=>{
    t.mock.timers.enable({apis:['setTimeout']});const c=picker(),a=deferred(),b=deferred();let index=0;
    clipboard(c,()=>[a,b][index++].promise);const first=c.copyToClipboard(),second=c.copyToClipboard();
    a.resolve();await first;assert.equal(c.copyClicked,false);b.resolve();await second;assert.equal(c.copyClicked,true);
    c.syncColor('#FF0000');assert.equal(c.copyClicked,false);t.mock.timers.tick(700);assert.equal(c.copyClicked,false);
});

test('Color Picker color change, disable and disconnect invalidate pending clipboard feedback',async()=>{
    for(const cancel of [c=>c.syncColor('#FF0000'),c=>{c.disabled=true;c.interactionChanged();},c=>c.disconnectedCallback()]) {
        const c=picker(), p=deferred();clipboard(c,()=>p.promise);const work=c.copyToClipboard();cancel(c);p.resolve();await work;assert.equal(c.copyClicked,false);
    }
});

test('Color Picker drag rejects secondary buttons and invalid coordinates or geometry',()=>{
    const {c,area,mouse,listeners}=dragFixture();
    c.handleColorPick(mouse(60,70,2));c.handleHuePick(mouse(60,70,1));c.handleColorPick(mouse(NaN));assert.equal(listeners.size,0);
    area.getBoundingClientRect=()=>({left:0,top:0,width:Infinity,height:100});c.handleHuePick(mouse());c.handleColorPick(mouse());assert.equal(listeners.size,0);
});

test('Color Picker drag uses owning document and stale callbacks cannot mutate a new drag',()=>{
    const {c,mouse,listeners}=dragFixture();c.handleColorPick(mouse());assert.equal(c.saturation,50);assert.equal(c.brightness,50);
    const oldMove=listeners.get('mousemove'),oldStop=listeners.get('mouseup');c.handleHuePick(mouse(35));assert.equal(c.hue,90);
    const fresh=c.dragScope.signal;oldMove(mouse(110,20));oldStop();assert.equal(c.saturation,50);assert.equal(fresh.aborted,false);
    listeners.get('mousemove')(mouse(85));assert.equal(c.hue,270);listeners.get('blur')();assert.equal(fresh.aborted,true);
    listeners.get('mousemove')(mouse(110));assert.equal(c.hue,270);
});
