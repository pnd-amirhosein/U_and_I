import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { component, nodes, evaluateSource, root } from '../helpers/component-source.mjs';
const { formScalar, syncCompoundForm, withoutFormAttributes, disabledByFieldset, NativeResetBridge } = evaluateSource(resolve(root, 'packages/core/utils/helpers/nativeForms.ts'), () => assert.fail('Unexpected import'));

function formFixture(folder, name, fieldName = 'field') {
    const c = component(folder, name);
    const attrs = new Map(fieldName ? [['name', fieldName]] : []);
    c.hostEl.getAttribute = key => attrs.get(key) ?? null;
    c.hostEl.setAttribute = (key, value) => attrs.set(key, value);
    c.hostEl.removeAttribute = key => attrs.delete(key);
    c.hostEl.dispatchEvent = () => true;
    c.formInternals = {
        value: null, flags: {}, message: '',
        setFormValue(value) { this.value = value; },
        setValidity(flags, message) { this.flags = flags; this.message = message ?? ''; }
    };
    const changes = [];
    c.valueChange = { emit: value => changes.push(value) };
    return { c, attrs, internals: c.formInternals, changes };
}
const node = (c, tag) => nodes(c.render(), n => n.tag === tag)[0];
const entries = internals => [...internals.value.entries()];

// Native values must be independent of localized display and lossy string coercion.
test('serializes local civil dates, falsy primitives and JSON objects; rejects unserializable values', () => {
    assert.equal(formScalar(new Date(2026, 11, 2, 23, 45)), '2026-12-02');
    assert.equal(formScalar(new Date(NaN)), null);
    assert.equal(formScalar(false), 'false'); assert.equal(formScalar(0), '0');
    assert.equal(formScalar({ code: 'DE', name: 'Germany' }), '{"code":"DE","name":"Germany"}');
    assert.equal(formScalar(null), null); assert.equal(formScalar(''), '');
    const cycle = {}; cycle.self = cycle;
    assert.throws(() => formScalar(cycle)); assert.throws(() => formScalar(NaN));
});

test('required, readonly, disabled and serialization failure are independent of name and display', () => {
    const { c, internals } = formFixture('dropdown', 'EUIDropdown');
    c.required = true; c.componentWillLoad();
    assert.equal(internals.value, null); assert.deepEqual(internals.flags, { valueMissing: true });
    c.selectItem(0); assert.equal(internals.value, '0'); assert.deepEqual(internals.flags, {});
    const cycle = {}; cycle.self = cycle; c.selectItem(cycle);
    assert.equal(internals.value, null); assert.deepEqual(internals.flags, { customError: true });
    c.readonly = true; c.syncFormValue(); assert.deepEqual(internals.flags, {});
    c.readonly = false; c.selectItem(false); assert.equal(internals.value, 'false');
    c.formDisabledCallback(true); assert.equal(internals.value, null); assert.deepEqual(internals.flags, {});
    c.formDisabledCallback(false); assert.equal(internals.value, 'false');
});

test('legacy nativeAttrs name/form remain usable; host names win; search attrs cannot leak', () => {
    const { c, attrs, internals } = formFixture('dropdown', 'EUIDropdown', '');
    c.nativeAttrs = { name: 'legacy', form: 'external', required: '', pattern: 'x', 'aria-label': 'Country' };
    c.defaultSelection = 'DE'; c.componentWillLoad();
    assert.deepEqual(entries(internals), [['legacy', 'DE']]); assert.equal(attrs.get('form'), 'external');
    attrs.set('name', 'country'); c.name = 'country'; c.syncFormValue(); assert.equal(internals.value, 'DE');
    const input = node(c, 'eui-input').props;
    for (const key of ['name','form','required','pattern']) assert.equal(input[key], undefined);
    assert.equal(input['aria-label'], 'Country'); assert.equal(input['data-eui-form-editor'], 'true');
    c.nativeAttrs = {}; c.form = 'external'; c.syncFormValue(); assert.equal(attrs.has('form'), false);
    assert.deepEqual(withoutFormAttributes({ NAME: 'x', maxLength: 2, title: 'ok' }), { title: 'ok' });
});

test('Dropdown controlled values submit accepted selection synchronously and reset silently', () => {
    const { c, internals, changes } = formFixture('dropdown','EUIDropdown');
    const original = { code:'DE', name:'Germany' }, next = { code:'FR', name:'France' };
    c.displayField = 'name'; c.value = original; c.componentWillLoad();
    c.query = 'typing'; c.selectItem(next);
    assert.equal(internals.value, JSON.stringify(original)); assert.equal(c.query, 'Germany');
    assert.deepEqual(changes, [next]);
    c.value = next; c.selectionChanged(); assert.equal(internals.value, JSON.stringify(next));
    c.formResetCallback(); assert.equal(internals.value, JSON.stringify(next)); assert.deepEqual(changes, [next]);
});

test('Dropdown uncontrolled object reset restores label and form entry after repeated outside dismissal without another event', () => {
    const {c, internals, changes} = formFixture('dropdown','EUIDropdown','choice');
    const initial = {id:1,name:'Alpha'}, next = {id:2,name:'Beta'}, editor = {value:''};
    c.hostEl.querySelector = selector => selector === 'eui-input' ? editor : null;
    c.data = [initial,next]; c.displayField = 'name'; c.defaultSelection = initial;
    c.componentWillLoad();
    assert.equal(internals.value, JSON.stringify(initial)); assert.equal(editor.value, 'Alpha');
    c.selectItem(next); assert.equal(internals.value, JSON.stringify(next));
    c.handleOutsideClick({composedPath:()=>[]}); c.handleBlur();
    assert.equal(editor.value,'Beta'); assert.deepEqual(changes,[next]);
    c.formResetCallback(); c.componentDidRender();
    assert.equal(internals.value, JSON.stringify(initial)); assert.equal(editor.value,'Alpha');
    assert.equal(c.selectedItem,initial); assert.deepEqual(changes,[next]);
    c.handleOutsideClick({composedPath:()=>[]}); c.formResetCallback();
    assert.equal(internals.value, JSON.stringify(initial)); assert.equal(editor.value,'Alpha');
    assert.deepEqual(changes,[next]);
});

test('Dropdown legacy query is never a successful value and unmanaged reset restores initial display', () => {
    const { c, internals, changes } = formFixture('dropdown','EUIDropdown');
    c.defaultValue = 'Initial query'; c.componentWillLoad(); assert.equal(internals.value, null);
    c.selectItem('accepted'); assert.equal(internals.value, 'accepted');
    c.formResetCallback(); assert.equal(internals.value, null); assert.equal(c.query, 'Initial query');
    assert.deepEqual(changes,['accepted']);
});

test('Autocomplete resets accepted defaults and aborts pending suggestion work without value events', () => {
    const { c, internals, changes } = formFixture('autocomplete','EUIAutoComplete');
    c.defaultValue = 'A'; c.componentWillLoad(); c.selectItem('B');
    const signal = c.requestScope.reset(); c.formResetCallback();
    assert.equal(signal.aborted, true); assert.equal(internals.value, 'A'); assert.equal(c.query,'A');
    assert.deepEqual(changes, ['B']);
});

test('Chips repeats entries in order and reset restores a copied initial selection', async () => {
    const { c, internals, changes } = formFixture('chips','EUIChips','tags');
    c.defaultValue = ['a', { id: 2 }]; c.required = true; c.componentWillLoad();
    assert.deepEqual(entries(internals), [['tags','a'],['tags','{"id":2}']]);
    await c.clearValue(); assert.equal(internals.value, null); assert.deepEqual(internals.flags,{valueMissing:true});
    c.formResetCallback(); assert.deepEqual(entries(internals), [['tags','a'],['tags','{"id":2}']]);
    assert.deepEqual(changes,[[]]); assert.notEqual(c.selectedChips,c.defaultValue);
    c.name = 'new-tags'; c.syncFormValue(); assert.deepEqual(entries(internals).map(x=>x[0]), ['new-tags','new-tags']);
});

test('Datepicker serializes local day, excludes cleared dates and resets without notification', () => {
    const { c, internals, changes } = formFixture('datepicker','EUIDatepicker','date');
    c.defaultSelection = new Date(2024,1,29,23,59); c.componentWillLoad();
    assert.equal(internals.value, '2024-02-29'); c.changeDay({detail:new Date(2024,2,1)});
    assert.equal(internals.value, '2024-03-01'); c.clear(true); assert.equal(internals.value,null);
    c.formResetCallback(); assert.equal(internals.value,'2024-02-29'); assert.equal(changes.length,2);
});

test('Checkbox submits true only, required rejects partial, reset restores initial accepted state', () => {
    const { c, internals, changes } = formFixture('checkbox','EUICheckbox');
    c.required = true; c.defaultValue = 'partial'; c.componentWillLoad();
    assert.equal(internals.value,null); assert.deepEqual(internals.flags,{valueMissing:true});
    c.toggle(); assert.equal(internals.value,'true'); assert.deepEqual(internals.flags,{});
    c.formDisabledCallback(true); c.toggle(); assert.equal(internals.value,null); assert.deepEqual(changes,['true']);
    c.formDisabledCallback(false); assert.equal(internals.value,'true');
    c.formResetCallback(); assert.equal(c.value,'partial'); assert.deepEqual(changes,['true']);
});

test('Radio group owns one accepted value and child radios do not create duplicate entries', () => {
    const { c, internals, changes } = formFixture('radio-group','EUIRadioGroup','choice');
    const radio = component('radio-group/radio','EUIRadio');
    radio.nativeAttrs = {name:'choice',form:'external',required:''};
    radio.hostEl.closest = () => c.hostEl;
    assert.equal(node(radio,'input').props.name,undefined); assert.equal(node(radio,'input').props.form,undefined);
    radio.hostEl.closest = () => null;
    assert.equal(node(radio,'input').props.name,'choice'); assert.equal(node(radio,'input').props.form,'external');
    c.defaultValue = 'a'; c.changed = {emit:()=>{}}; c.componentWillLoad();
    const target = { tagName:'EUI-RADIO',closest:()=>c.hostEl };
    c.handleRadioSelected({target,detail:'b'}); assert.equal(internals.value,'b');
    c.formResetCallback(); assert.equal(internals.value,'a'); assert.deepEqual(changes,['b']);
});

test('Slider and Toggle submit domain numbers, not percentages or display labels', () => {
    const slider = formFixture('slider','EUISlider'); slider.c.defaultValue=.25; slider.c.change={emit:()=>{}}; slider.c.componentWillLoad();
    slider.c.requestValue(.73); assert.equal(slider.internals.value,'0.73'); slider.c.formResetCallback(); assert.equal(slider.internals.value,'0.25');
    const toggle = formFixture('toggle','EUIToggle'); toggle.c.data=[{text:'Off'},{text:'On'}]; toggle.c.valueChanged={emit:()=>{}}; toggle.c.componentWillLoad();
    toggle.c.select(1); assert.equal(toggle.internals.value,'1'); toggle.c.scheduleMoveIsland=()=>{}; toggle.c.formResetCallback(); assert.equal(toggle.internals.value,'0');
});

test('Color Picker submits only confirmed hex, resets the accepted color and excludes drafts', () => {
    const { c, internals, changes } = formFixture('color-picker','EUIColorPicker');
    c.defaultValue='#ABC'; c.changed={emit:()=>{}}; c.componentWillLoad(); assert.equal(internals.value,'#AABBCC');
    c.hex='#123456'; assert.equal(internals.value,'#AABBCC'); c.confirmColor(); assert.equal(internals.value,'#123456');
    c.formResetCallback(); assert.equal(internals.value,'#AABBCC'); assert.deepEqual(changes,['#123456']);
});

for (const [folder,name] of [['input','EUIInput'],['textarea','EUITextarea']]) {
    test(`${folder} bridges custom invalid state to native constraint validation and restores controlled accepted submission`, async () => {
        const c = component(folder,name); const field = { value:'', form:{}, setCustomValidity(message){this.message=message;} };
        c.inputEl=field; c.value='ok'; c.valueMode='controlled'; c.validation={required:true}; c.componentWillLoad();
        c.invalid=true; c.errorMessage=''; c.syncNativeValidity(); assert.equal(field.message,'Invalid value.');
        c.readonly=true; c.syncNativeValidity(); assert.equal(field.message,''); c.readonly=false; c.invalid=false; c.syncNativeValidity();
        c.valueChange={emit:next=>{assert.equal(next,'draft');assert.equal(field.value,'ok');}};
        field.value='draft'; c.onInput({target:field}); assert.equal(field.value,'ok'); await Promise.resolve();
        c.value=''; c.valueChanged(''); assert.notEqual(field.message,'');
    });
}

test('NativeResetBridge uses live form owner, respects cancellation and ignores stale/disconnected fields', async () => {
    const root = new EventTarget(); let resets=0;
    const formA={}, formB={}; const field = { form:formA,isConnected:true,getRootNode:()=>root };
    const bridge=new NativeResetBridge(); bridge.sync(field,()=>resets++);
    const fire=(form,cancel=false)=>{const event=new Event('reset',{cancelable:true});Object.defineProperty(event,'target',{value:form});if(cancel)event.preventDefault();root.dispatchEvent(event);};
    fire(formA,true); await Promise.resolve(); assert.equal(resets,0);
    field.form=formB; fire(formA); fire(formB); await Promise.resolve(); assert.equal(resets,1);
    fire(formB); bridge.clear(); await Promise.resolve(); assert.equal(resets,1);
    bridge.sync(field,()=>resets++); field.isConnected=false; fire(formB); await Promise.resolve(); assert.equal(resets,1);
});

test('disabled fieldset honors first legend and nested ancestor constraints', () => {
    const host={};const legend={tagName:'LEGEND',contains:x=>x===host};const fieldset={tagName:'FIELDSET',disabled:true,children:[legend]};
    host.parentElement=fieldset; assert.equal(disabledByFieldset(host),false);
    fieldset.children=[]; assert.equal(disabledByFieldset(host),true); fieldset.disabled=false; assert.equal(disabledByFieldset(host),false);
});
