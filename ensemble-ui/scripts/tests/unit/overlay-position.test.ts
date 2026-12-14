import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CleanupScope } from '../../../packages/core/utils/helpers/lifecycle.ts';
import { createOverlayPositioner } from '../../../packages/core/utils/helpers/overlayPosition.ts';

function fixture() {
    const scope = new CleanupScope();
    const trigger = { isConnected: true, offsetWidth: 120 };
    const popup = { isConnected: true, style: {} as Record<string, string> };
    const requests: { resolve: (point: { x: number; y: number }) => void; reject: (reason: unknown) => void; width: string; position: string; options: unknown }[] = [];
    const observers: { update: () => void; disposed: number }[] = [];
    const position = createOverlayPositioner((_trigger, _popup, update) => {
        const observer = { update, disposed: 0 };
        observers.push(observer);
        update();
        return () => { observer.disposed++; };
    }, (_trigger, _popup, options) => new Promise((resolve, reject) => {
        requests.push({ resolve, reject, width: popup.style.width, position: popup.style.position, options });
    }));
    const open = (options?: Parameters<typeof position>[3]) => position(scope, trigger as HTMLElement, popup as unknown as HTMLElement, options);
    return { scope, trigger, popup, requests, observers, open };
}

const settle = async () => { await Promise.resolve(); };

test('sets layout and matched width before the first measurement', async () => {
    const f = fixture();
    f.open();
    assert.equal(f.requests[0].width, '120px');
    assert.equal(f.requests[0].position, 'absolute');
    assert.equal(f.popup.style.visibility, 'hidden');
    assert.deepEqual(f.requests[0].options, { placement: 'bottom-start', gap: 6, viewportPadding: 8, matchWidth: true });
    f.requests[0].resolve({ x: 20.5, y: 40 });
    await settle();
    assert.equal(f.popup.style.left, '20.5px');
    assert.equal(f.popup.style.top, '40px');
    assert.equal(f.popup.style.visibility, 'visible');
    assert.equal(f.popup.style.zIndex, '9999');
    f.scope.clear();
});

test('supports natural width and alternate placement without overriding width', async () => {
    const f = fixture();
    f.popup.style.width = '240px';
    f.open({ placement: 'top', gap: 8, viewportPadding: 0, matchWidth: false });
    assert.equal(f.requests[0].width, '240px');
    assert.deepEqual(f.requests[0].options, { placement: 'top', gap: 8, viewportPadding: 0, matchWidth: false });
    f.requests[0].resolve({ x: 10, y: 20 });
    await settle();
    assert.equal(f.popup.style.width, '240px');
    f.scope.clear();
});

test('remeasures the current trigger width on observer updates', async () => {
    const f = fixture();
    f.open();
    f.trigger.offsetWidth = 180;
    f.observers[0].update();
    assert.equal(f.requests[1].width, '180px');
    f.requests[0].resolve({ x: 10, y: 20 });
    f.requests[1].resolve({ x: 30, y: 40 });
    await settle();
    assert.equal(f.popup.style.left, '30px');
    f.scope.clear();
});

test('older measurements cannot overwrite the newest result in the same lifetime', async () => {
    const f = fixture();
    f.open();
    f.observers[0].update();
    f.requests[1].resolve({ x: 70, y: 80 });
    await settle();
    f.requests[0].resolve({ x: 10, y: 20 });
    await settle();
    assert.equal(f.popup.style.left, '70px');
    assert.equal(f.popup.style.top, '80px');
    f.scope.clear();
});

test('reopening disposes the previous observer and rejects its pending result', async () => {
    const f = fixture();
    f.open();
    f.open();
    assert.equal(f.observers[0].disposed, 1);
    f.observers[0].update();
    assert.equal(f.requests.length, 2);
    f.requests[0].resolve({ x: 10, y: 20 });
    await settle();
    assert.equal(f.popup.style.left, undefined);
    f.requests[1].resolve({ x: 30, y: 40 });
    await settle();
    assert.equal(f.popup.style.left, '30px');
    f.scope.clear();
    f.scope.clear();
    assert.equal(f.observers[1].disposed, 1);
});

test('closing before measurement completes prevents stale writes', async () => {
    const f = fixture();
    f.open();
    f.scope.clear();
    f.requests[0].resolve({ x: 10, y: 20 });
    await settle();
    assert.equal(f.popup.style.left, undefined);
    assert.equal(f.popup.style.visibility, 'hidden');
    assert.equal(f.observers[0].disposed, 1);
});

test('disconnected elements and nonfinite coordinates are never positioned', async () => {
    const f = fixture();
    f.open();
    f.popup.isConnected = false;
    f.requests[0].resolve({ x: 10, y: 20 });
    await settle();
    assert.equal(f.popup.style.left, undefined);
    f.observers[0].update();
    assert.equal(f.requests.length, 1);
    f.popup.isConnected = true;
    f.observers[0].update();
    f.requests[1].resolve({ x: NaN, y: 20 });
    await settle();
    assert.equal(f.popup.style.left, undefined);
    f.scope.clear();
});

test('handles current measurement rejection and permits a later successful update', async (t) => {
    const f = fixture();
    const warn = t.mock.method(console, 'warn', () => {});
    f.open();
    f.requests[0].reject(new Error('fixture error'));
    await settle();
    assert.equal(warn.mock.callCount(), 1);
    assert.equal(f.popup.style.visibility, 'hidden');
    f.observers[0].update();
    f.requests[1].resolve({ x: 12, y: 34 });
    await settle();
    assert.equal(f.popup.style.left, '12px');
    f.scope.clear();
});

test('a full-field geometry anchor preserves native input theme inheritance and stale-result guards', async () => {
    const scope = new CleanupScope();
    const input = { isConnected: true, offsetWidth: 120 } as HTMLElement;
    const anchor = { isConnected: true, offsetWidth: 240 } as HTMLElement;
    const popup = { isConnected: true, style: {} } as HTMLElement;
    let update!: () => void;
    let resolve!: (point: { x: number; y: number }) => void;
    let prepared = false;
    const position = createOverlayPositioner((observed, _, next) => {
        assert.equal(observed, anchor);
        update = next;
        return () => {};
    }, measured => {
        assert.equal(measured, anchor);
        return new Promise(next => { resolve = next; });
    }, (_, themed) => {
        assert.equal(themed, input);
        prepared = true;
    });
    position(scope, input, popup, {}, anchor);
    assert.ok(prepared);
    update();
    assert.equal(popup.style.width, '240px');
    Object.defineProperty(anchor, 'offsetWidth', { value: 180, configurable: true });
    update();
    assert.equal(popup.style.width, '180px');
    Object.defineProperty(anchor, 'isConnected', { value: false, configurable: true });
    resolve({ x: 25, y: 30 });
    await settle();
    assert.equal(popup.style.left, undefined);
    scope.clear();
});

test('first-position callback runs once for the accepted measurement and never after cleanup', async () => {
    const scope = new CleanupScope();
    const trigger = { isConnected: true, offsetWidth: 120 } as HTMLElement;
    const popup = { isConnected: true, style: {} } as HTMLElement;
    const pending: ((point: { x: number; y: number }) => void)[] = [];
    let update!: () => void, calls = 0;
    const position = createOverlayPositioner((_trigger, _popup, callback) => { update = callback; update(); return () => {}; },
        () => new Promise(resolve => pending.push(resolve)));
    position(scope, trigger, popup, {}, trigger, () => { calls++; assert.equal(popup.style.visibility, 'visible'); });
    update(); pending[0]({x:1,y:1}); await settle(); assert.equal(calls,0);
    pending[1]({x:2,y:2}); await settle(); assert.equal(calls,1);
    update(); pending[2]({x:3,y:3}); await settle(); assert.equal(calls,1);
    position(scope, trigger, popup, {}, trigger, () => calls++); scope.clear();
    pending[3]({x:4,y:4}); await settle(); assert.equal(calls,1);
});

test('an observed detached anchor hides an orphan popup and resumes on reattachment', async () => {
    const f=fixture();f.open();f.requests[0].resolve({x:1,y:2});await settle();
    assert.equal(f.popup.style.visibility,'visible');
    f.trigger.isConnected=false;f.observers[0].update();assert.equal(f.popup.style.visibility,'hidden');
    f.trigger.isConnected=true;f.observers[0].update();f.requests[1].resolve({x:3,y:4});await settle();
    assert.equal(f.popup.style.visibility,'visible');assert.equal(f.popup.style.left,'3px');f.scope.clear();
});

test('overlay setup exceptions dispose partial resources and invalidate already queued measurements', async t => {
    const scope=new CleanupScope(),trigger={isConnected:true,offsetWidth:120} as HTMLElement;
    const popup={isConnected:true,style:{}} as HTMLElement;
    let disposed=0,resolve!: (point:{x:number;y:number})=>void;
    const warn=t.mock.method(console,'warn',()=>{});
    const position=createOverlayPositioner((_a,_b,update)=>{update();throw new Error('observer failure');},
        ()=>new Promise(ok=>{resolve=ok;}), s=>s.add(()=>disposed++));
    assert.doesNotThrow(()=>position(scope,trigger,popup));assert.equal(disposed,1);assert.equal(warn.mock.callCount(),1);
    resolve({x:2,y:3});await settle();assert.equal(popup.style.visibility,'hidden');assert.equal(popup.style.left,undefined);
    scope.clear();assert.equal(disposed,1);
});
