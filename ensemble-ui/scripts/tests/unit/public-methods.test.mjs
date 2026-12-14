import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';

const texts = [['input', 'EUIInput'], ['textarea', 'EUITextarea']];
const selections = [['dropdown', 'EUIDropdown', 'defaultSelection'], ['autocomplete', 'EUIAutoComplete', 'defaultValue']];
const focusable = [...texts, ...selections, ['chips', 'EUIChips'], ['datepicker', 'EUIDatepicker']];
function fixture(folder, name, legacyName) {
    const control = component(folder, name);
    const values = [], legacy = [];
    control.valueChange = { emit: value => values.push(value) };
    if (legacyName) control[legacyName] = { emit: value => legacy.push(value) };
    return { control, values, legacy };
}
function popup() {
    return { style: {}, removed: 0, remove() { this.removed++; } };
}

for (const [folder, name] of focusable) {
    test(`${folder}: public focus permits readonly but not disabled, detached or natively disabled controls`, async () => {
        const { control, values } = fixture(folder, name);
        let count = 0, nativeDisabled = false;
        const target = { isConnected: true, matches: selector => selector === ':disabled' && nativeDisabled, focus: () => count++ };
        control.inputEl = target;
        control.hostEl.querySelector = selector => selector === 'eui-input input' ? target : null;
        control.componentWillLoad();
        await control.setFocus(); assert.equal(count, 1);
        control.readonly = true; await control.setFocus(); assert.equal(count, 2);
        control.disabled = true; await control.setFocus(); assert.equal(count, 2);
        control.disabled = false; control.nativeAttrs = { disabled: '' }; await control.setFocus(); assert.equal(count, 2);
        control.nativeAttrs = undefined; nativeDisabled = true; await control.setFocus(); assert.equal(count, 2);
        nativeDisabled = false; control.hostEl.isConnected = false; await control.setFocus(); assert.equal(count, 2);
        control.hostEl.isConnected = true; target.isConnected = false; await control.setFocus(); assert.equal(count, 2);
        control.inputEl = undefined; control.hostEl.querySelector = () => null; await control.setFocus(); assert.equal(count, 2);
        assert.deepEqual(values, []);
    });
}

for (const [folder, name] of texts) {
    test(`${folder}: clearValue preserves legacy clear, respects locks and is silent on empty text`, async () => {
        const { control, values, legacy } = fixture(folder, name, 'clear');
        control.defaultValue = 'start'; control.componentWillLoad();
        control.noClearButton = true;
        for (const flag of ['disabled', 'readonly']) {
            control[flag] = true; await control.clearValue(); assert.equal(control.value, 'start'); control[flag] = false;
        }
        control.hostEl.isConnected = false; await control.clearValue(); assert.equal(control.value, 'start');
        control.hostEl.isConnected = true; await control.clearValue(); await control.clearValue();
        assert.equal(control.value, ''); assert.deepEqual(values, ['']); assert.deepEqual(legacy, [null]);
    });
    test(`${folder}: controlled clear requests do not commit until accepted`, async () => {
        const { control, values, legacy } = fixture(folder, name, 'clear');
        control.valueMode = 'controlled'; control.value = 'accepted'; control.componentWillLoad();
        await control.clearValue(); assert.equal(control.value, 'accepted'); assert.deepEqual(values, ['']);
        control.valueChange.emit = value => { values.push(value); control.value = value; control.valueChanged(value); };
        await control.clearValue(); await control.clearValue(); assert.equal(control.value, '');
        assert.deepEqual(values, ['', '']); assert.deepEqual(legacy, [null, null]);
    });
    test(`${folder}: validate reveals deferred feedback, returns effective result and emits no synthetic events`, async () => {
        const { control, values } = fixture(folder, name);
        let calls = 0;
        control.validation = { custom: value => { calls++; return value === 'valid' || 'Local error'; } };
        control.validationDisplay = 'blur'; control.hostEl.dispatchEvent = () => assert.fail('Unexpected DOM event');
        control.componentWillLoad(); assert.equal(calls, 1);
        assert.equal(nodes(control.render(), withClass('alert-text')).length, 0);
        assert.deepEqual(await control.validate(), { valid: false, message: 'Local error' }); assert.equal(calls, 2);
        assert.deepEqual(nodes(control.render(), withClass('alert-text')).map(n => n.children[0]), ['Local error']);
        control.value = 'valid'; control.valueChanged('valid'); assert.deepEqual(await control.validate(), { valid: true });
        control.invalid = true; control.errorMessage = ''; control.disabled = true;
        assert.deepEqual(await control.validate(), { valid: false, message: '' });
        control.invalid = false; control.errorMessage = undefined; assert.deepEqual(await control.validate(), { valid: true });
        assert.deepEqual(values, []);
    });
}

for (const [folder, name, defaultProp] of selections) {
    test(`${folder}: clearValue closes suggestions, preserves controlled values and clears falsy defaults`, async () => {
        const { control, values, legacy } = fixture(folder, name, 'itemSelected');
        control[defaultProp] = false; control.componentWillLoad();
        const list = popup(); control.dropdownEl = list; control.query = 'draft'; control.suggestions = [1];
        const signal = control.positionScope.reset();
        await control.clearValue(); await control.clearValue();
        assert.equal(control.selectedItem, null); assert.equal(control.query, '');
        assert.equal(list.removed, 1); assert.equal(signal.aborted, true); assert.deepEqual(values, [null]); assert.deepEqual(legacy, []);
        const managed = fixture(folder, name, 'itemSelected');
        managed.control.value = 0; managed.control.componentWillLoad();
        managed.control.readonly = true; await managed.control.clearValue(); assert.deepEqual(managed.values, []);
        managed.control.readonly = false; await managed.control.clearValue(); assert.equal(managed.control.selectedItem, 0);
        managed.control.valueChange.emit = value => { managed.values.push(value); managed.control.value = value; managed.control.selectionChanged(); };
        await managed.control.clearValue(); assert.equal(managed.control.selectedItem, null);
        assert.deepEqual(managed.values, [null, null]); assert.deepEqual(managed.legacy, []);
    });
}

test('dropdown: clearing legacy text through public API never toggles suggestions open', async () => {
    const { control, values } = fixture('dropdown', 'EUIDropdown');
    control.defaultValue = 'legacy text'; control.data = ['one']; control.componentWillLoad();
    control.renderDropdown = () => assert.fail('clearValue must not open suggestions');
    await control.clearValue(); assert.equal(control.query, ''); assert.deepEqual(values, []);
});

for (const [folder, name, render, field, scope] of [
    ['dropdown', 'EUIDropdown', 'renderDropdown', 'dropdownEl', 'positionScope'],
    ['chips', 'EUIChips', 'renderChips', 'chipsEl', 'suggestionsScope'],
    ['datepicker', 'EUIDatepicker', 'renderDatepicker', 'datepickerEl', 'positionScope'],
    ['color-picker', 'EUIColorPicker', 'showPopup', 'popupEl', 'positionScope'],
]) {
    test(`${folder}: public open/close are idempotent, open honors locks, close disposes while locked`, async () => {
        const { control, values } = fixture(folder, name);
        control.data = ['one']; control.componentWillLoad(); let calls = 0, list;
        control[render] = () => { calls++; list = popup(); control[field] = list; control[scope].reset(); };
        for (const flag of ['disabled', 'readonly']) { control[flag] = true; await control.open(); control[flag] = false; }
        control.hostEl.isConnected = false; await control.open(); assert.equal(calls, 0);
        control.hostEl.isConnected = true; await control.open(); await control.open(); assert.equal(calls, 1);
        const signal = control[scope].signal;
        control.disabled = true; await control.close(); await control.close();
        assert.equal(control[field], null); assert.equal(list.removed, 1); assert.equal(signal.aborted, true);
        control.disabled = false; await control.open(); assert.equal(calls, 2); await control.close(); assert.deepEqual(values, []);
    });
}

test('autocomplete: open uses current query, does not duplicate pending fetch, close invalidates late results', async () => {
    const { control, values } = fixture('autocomplete', 'EUIAutoComplete');
    control.defaultValue = 'chosen'; control.componentWillLoad(); control.query = 'query';
    let finish, calls = [];
    control.fetchSuggestions = query => { calls.push(query); return new Promise(resolve => { finish = resolve; }); };
    control.renderDropdown = () => assert.fail('Obsolete response must not render');
    control.disabled = true; await control.open(); control.disabled = false;
    const pending = control.open(); await control.open(); assert.deepEqual(calls, ['query']);
    await control.close(); assert.equal(control.fetching, false); assert.equal(control.query, 'chosen');
    finish(['obsolete']); await pending; assert.deepEqual(control.suggestions, []); assert.deepEqual(values, []);
    control.fetchSuggestions = async query => { calls.push(query); return ['new']; };
    control.renderDropdown = () => { control.dropdownEl = popup(); };
    await control.open(); await control.open(); assert.deepEqual(calls, ['query', 'chosen']);
    const list = control.dropdownEl; await control.close(); assert.equal(list.removed, 1);
});

test('chips: clearValue requests the whole collection, not query; closes both menus without mutating defaults', async () => {
    const { control, values } = fixture('chips', 'EUIChips', 'itemSelected');
    const initial = Object.freeze([0, false]); control.defaultValue = initial; control.componentWillLoad();
    control.chipsEl = popup(); control.chipsMenuEl = popup(); control.typingMode = true; control.query = 'draft';
    const a = control.suggestionsScope.reset(), b = control.menuScope.reset();
    await control.clearValue(); await control.clearValue();
    assert.deepEqual(control.selectedChips, []); assert.deepEqual(initial, [0, false]); assert.deepEqual(values, [[]]);
    assert.equal(control.typingMode, false); assert.equal(control.query, ''); assert.equal(control.chipsEl, null); assert.equal(control.chipsMenuEl, null);
    assert.equal(a.aborted && b.aborted, true);
});

test('chips: controlled clear can be rejected or accepted; notifications are independent arrays', async () => {
    const { control, values } = fixture('chips', 'EUIChips');
    control.value = Object.freeze([0, false]); control.componentWillLoad();
    control.readonly = true; await control.clearValue(); assert.deepEqual(values, []); control.readonly = false;
    await control.clearValue(); assert.deepEqual(control.selectedChips, [0, false]); values[0].push('modified');
    control.valueChange.emit = value => { values.push(value); control.value = value; control.selectionChanged(); };
    await control.clearValue(); assert.deepEqual(control.selectedChips, []); assert.deepEqual(values, [['modified'], []]);
});

test('datepicker: public clear restores original DOM location and clears legacy display without reopening', async () => {
    const { control, values, legacy } = fixture('datepicker', 'EUIDatepicker', 'dateChanged');
    control.componentWillLoad(); const list = popup(); const input = { value: 'date' };
    control.hostEl.querySelector = selector => selector === 'eui-input' ? input : null;
    control.datepickerEl = list; let restores = 0;
    control.popupParent = { insertBefore(node) { assert.equal(node, list); restores++; } };
    control.renderDatepicker = () => assert.fail('clearValue must not reopen calendar');
    await control.clearValue(); await control.clearValue();
    assert.equal(input.value, ''); assert.equal(control.dateCleared, true); assert.equal(restores, 1);
    assert.equal(list.style.display, 'none'); assert.deepEqual(values, [null]); assert.deepEqual(legacy, []);
});

test('datepicker: controlled clear preserves date on rejection and follows synchronous acceptance', async () => {
    const { control, values } = fixture('datepicker', 'EUIDatepicker');
    control.value = new Date(2026, 10, 19); control.componentWillLoad();
    await control.clearValue(); assert.equal(control.dateCleared, false);
    control.valueChange.emit = value => { values.push(value); control.value = value; control.selectionChanged(); };
    await control.clearValue(); assert.equal(control.dateCleared, true); assert.deepEqual(values, [null, null]);
});

test('color picker: close discards draft and cancels drag without confirming a color', async () => {
    const { control, values, legacy } = fixture('color-picker', 'EUIColorPicker', 'changed');
    control.defaultValue = '#0066FF'; control.componentWillLoad(); control.hex = '#FF0000'; control.popupEl = popup();
    const drag = control.dragScope.reset(); await control.close();
    assert.equal(control.previousHex, '#0066FF'); assert.equal(control.hex, '#0066FF'); assert.equal(drag.aborted, true);
    assert.deepEqual(values, []); assert.deepEqual(legacy, []);
});
