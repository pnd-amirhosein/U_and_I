import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { evaluateSource, root } from '../helpers/component-source.mjs';
const dir = resolve(root, 'angular-build/forms/src');
const bridgeModule = evaluateSource(resolve(dir, 'value-bridge.ts'), id => { throw Error(id); });
const { ValueBridge, viewValue, ownsFocus, formTags } = bridgeModule;
const decorator = () => () => {};
const { EuiValueAccessor, euiCheckboxRequired } = evaluateSource(resolve(dir, 'value-accessor.ts'), id => {
    if (id === '@angular/core') return { Directive: decorator, Input: decorator, forwardRef: fn => fn, booleanAttribute: Boolean };
    if (id === '@angular/forms') return { NG_VALUE_ACCESSOR: Symbol(), NG_VALIDATORS: Symbol() };
    if (id === './value-bridge') return bridgeModule;
    throw Error(id);
});
function fixture(tag = 'eui-input') {
    const listeners = new Map(), docListeners = new Map(), ids = new Map(), children = [];
    const attrs = new Map();
    const document = { activeElement: null, getElementById: id => ids.get(id),
        addEventListener: (k, fn) => docListeners.set(k, fn), removeEventListener: (k, fn) => { if (docListeners.get(k) === fn) docListeners.delete(k); } };
    const host = { localName: tag, nodeType: 1, ownerDocument: document,
        contains: el => el === host || children.includes(el), getAttribute: k => attrs.get(k) ?? null,
        querySelectorAll: () => children.filter(el => el.getAttribute?.('aria-controls')),
        addEventListener: (k, fn) => listeners.set(k, fn), removeEventListener: (k, fn) => { if (listeners.get(k) === fn) listeners.delete(k); } };
    let zoneEntries = 0;
    const bridge = new ValueBridge(host, fn => { zoneEntries++; fn(); });
    const changes = []; let touches = 0;
    bridge.registerOnChange(v => changes.push(v)); bridge.registerOnTouched(() => touches++);
    function emit(detail, target = host, original = target) {
        listeners.get('valueChange')?.({ target, detail, composedPath: () => [original, host] });
    }
    function focus(target) {
        if (document.activeElement) docListeners.get('focusout')?.({target:document.activeElement});
        document.activeElement = target;
        if (target) docListeners.get('focusin')?.({target});
    }
    return { host, bridge, changes, children, document, attrs, ids, listeners, docListeners, emit, focus,
        get touches() { return touches; }, get zoneEntries() { return zoneEntries; } };
}
const tick = () => new Promise(resolve => queueMicrotask(resolve));

test('all eleven canonical form components opt into the accessor and controlled initialization', () => {
    const source = readFileSync(resolve(dir, 'value-accessor.ts'), 'utf8');
    assert.equal(formTags.length, 11);
    for (const tag of formTags) {
        for (const binding of ['formControlName','formControl','ngModel']) assert.ok(source.includes(`${tag}[${binding}]`));
        const f = fixture(tag); assert.notEqual(f.host.value, undefined);
        assert.match(source, /provide: NG_VALUE_ACCESSOR.*multi: true/);
        f.bridge.destroy();
    }
    assert.ok(!source.includes('eui-radio[formControl]'));
    for (const tag of ['eui-input','eui-textarea','eui-checkbox','eui-radio-group','eui-slider','eui-toggle']) assert.equal(fixture(tag).host.valueMode, 'controlled');
});
test('model writes and reset defaults are silent and typed', () => {
    for (const [tag, value] of [['eui-input',''],['eui-textarea',''],['eui-checkbox','null'],['eui-radio-group',null],['eui-slider',0],['eui-toggle',0],['eui-dropdown',null],['eui-auto-complete',null],['eui-chips',[]],['eui-datepicker',null],['eui-color-picker','#000000']]) {
        const f = fixture(tag); f.bridge.writeValue(null); assert.deepEqual(f.host.value,value); assert.deepEqual(f.changes,[]);
    }
});
test('objects, falsy selections, arrays, dates and color retain their domain', () => {
    const object = {code:'DE'}; assert.equal(viewValue('eui-dropdown',object),object);
    assert.equal(viewValue('eui-auto-complete',false),false); assert.equal(viewValue('eui-dropdown',0),0);
    const arr = [object, 0]; const copy = viewValue('eui-chips',arr); assert.deepEqual(copy,arr); assert.notEqual(copy,arr);
    const date = new Date(2026, 11, 2); const cloned = viewValue('eui-datepicker',date); assert.deepEqual(cloned,date); assert.notEqual(cloned,date);
    assert.equal(viewValue('eui-datepicker', new Date(NaN)),null); assert.equal(viewValue('eui-color-picker','#aBc'),'#AABBCC');
    assert.equal(viewValue('eui-slider',2),1); assert.equal(viewValue('eui-slider',NaN),0);
});
test('view request is accepted before notifying Angular, including delayed model updates', () => {
    const f = fixture('eui-dropdown'); const value = {code:'DE'}; let pending;
    f.bridge.registerOnChange(v => { assert.equal(f.host.value,value); pending = v; });
    f.emit(value); assert.equal(pending,value); assert.equal(f.zoneEntries,1);
    f.bridge.writeValue({code:'FR'}); assert.equal(f.host.value.code,'FR'); assert.equal(pending,value);
});
test('parent write during change callback remains authoritative', () => {
    const f = fixture('eui-input'); f.bridge.registerOnChange(() => f.bridge.writeValue('parent')); f.emit('draft'); assert.equal(f.host.value,'parent');
});
test('nested and retargeted editor events are ignored; canonical requests are emitted once', () => {
    const f = fixture('eui-chips'); const child = {nodeType:1};
    f.emit('search',child); f.emit('retargeted',f.host,child); f.emit(undefined); f.emit([1,2]);
    assert.deepEqual(f.changes,[[1,2]]); assert.deepEqual(f.host.value,[1,2]);
});
test('programmatic writes cannot echo synchronous custom events', () => {
    const f = fixture(); let current;
    Object.defineProperty(f.host,'value',{get:()=>current,set:v=>{current=v;f.emit(v);}});
    f.bridge.writeValue('model'); assert.deepEqual(f.changes,[]); f.emit('view'); assert.deepEqual(f.changes,['view']);
});
test('Angular disabled state suppresses requests and re-enables without losing value', () => {
    const f = fixture('eui-checkbox'); f.bridge.writeValue('true'); f.bridge.setDisabledState(true); f.emit('false');
    assert.equal(f.host.disabled,true); assert.equal(f.host.value,'true'); assert.deepEqual(f.changes,[]);
    f.bridge.setDisabledState(false); f.emit('partial'); assert.equal(f.host.disabled,false); assert.deepEqual(f.changes,['partial']);
});
test('focus changes within a composite field do not mark it touched', async () => {
    const f = fixture(); const input = {nodeType:1}, button = {nodeType:1}, external = {nodeType:1}; f.children.push(input,button);
    f.focus(input); f.focus(button); await tick(); assert.equal(f.touches,0);
    f.focus(external); await tick(); assert.equal(f.touches,1); f.focus(input); f.focus(external); await tick(); assert.equal(f.touches,2);
});
test('aria-controls detached focus remains inside the field and outside focus marks touched', async () => {
    const f = fixture('eui-datepicker'); const trigger = {nodeType:1,getAttribute:k=>({'aria-controls':'popup','aria-expanded':'true'}[k]??null)};
    const popupButton = {nodeType:1}; f.children.push(trigger); f.ids.set('popup',{contains:n=>n===popupButton});
    assert.equal(ownsFocus(f.host,popupButton),true); f.focus(trigger); f.focus(popupButton); await tick(); assert.equal(f.touches,0);
    f.focus(trigger); await tick(); assert.equal(f.touches,0); f.focus(null); await tick(); assert.equal(f.touches,1);
});
test('blur callback follows synchronous canonical value request', async () => {
    const f = fixture('eui-color-picker'); const sequence=[];
    f.bridge.registerOnChange(v=>sequence.push(v)); f.bridge.registerOnTouched(()=>sequence.push('touched'));
    f.focus(f.host); f.focus(null); f.emit('#112233'); await tick(); assert.deepEqual(sequence,['#112233','touched']);
});
test('disposal removes listeners and invalidates queued blur', async () => {
    const f = fixture(); f.focus(f.host); f.focus(null); f.bridge.destroy(); f.emit('stale'); await tick();
    assert.equal(f.listeners.size,0); assert.equal(f.docListeners.size,0); assert.equal(f.touches,0); assert.deepEqual(f.changes,[]);
});
test('checkbox required validation recognizes only the fully checked string state', () => {
    for (const value of ['false','null','partial',null,false,true]) assert.deepEqual(euiCheckboxRequired({value}),{required:true});
    assert.equal(euiCheckboxRequired({value:'true'}),null);
    const f = fixture('eui-checkbox'); f.bridge.destroy(); const access = new EuiValueAccessor({nativeElement:f.host},{runOutsideAngular:fn=>fn(),run:fn=>fn()});
    let notified=0; access.registerOnValidatorChange(()=>notified++); access.required=true; assert.deepEqual(access.validate({value:'partial'}),{required:true});
    access.required=false; assert.equal(access.validate({value:'partial'}),null); assert.equal(notified,2); access.ngOnDestroy();
});
test('Angular forms has a separate APF subpath and matching optional peer', () => {
    const pkg=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
    const lock=JSON.parse(readFileSync(resolve(root,'package-lock.json'),'utf8'));
    const primary=readFileSync(resolve(root,'angular-build/src/public-api.ts'),'utf8');
    assert.ok(!primary.includes('forms')); assert.equal(pkg.exports['./angular/forms'].types,'./dist-angular/forms/index.d.ts');
    assert.equal(pkg.peerDependenciesMeta['@angular/forms'].optional,true);
    for (const dep of ['@angular/common','@angular/forms','@angular/platform-browser']) assert.equal(lock.packages[`node_modules/${dep}`].version,lock.packages['node_modules/@angular/core'].version);
});

test('required bindings remain boolean for strict Angular wrapper templates', () => {
    const docs = readFileSync(resolve(root, 'docs/ANGULAR-FORMS.md'), 'utf8');
    assert.match(docs, /<eui-checkbox\b[^>]*\[required\]="true"/);
    // The core can still be built without the optional sibling showcase.
    for (const file of ['forms.component.ts', 'forms.component.spec.ts']) {
        const path = resolve(root, '../ensemble-angular/src/app', file);
        if (!existsSync(path)) continue;
        const source = readFileSync(path, 'utf8');
        assert.doesNotMatch(source, /<eui-(?:checkbox|dropdown)\b[^>]*\srequired(?:\s|\/?>)/);
        assert.match(source, /<eui-checkbox\b[^>]*\[required\]="true"/);
        if (file === 'forms.component.ts') assert.match(source, /<eui-dropdown\b[^>]*\[required\]="true"/);
    }
});
test('public checkbox validator depends only on the structural value contract', () => {
    const source = readFileSync(resolve(dir, 'value-accessor.ts'), 'utf8');
    assert.match(source, /export function euiCheckboxRequired\(control: \{ readonly value: unknown \}\)/);
    assert.equal(euiCheckboxRequired(Object.freeze({value:'true'})), null);
    assert.deepEqual(euiCheckboxRequired(Object.freeze({value:'partial'})), {required:true});
});
