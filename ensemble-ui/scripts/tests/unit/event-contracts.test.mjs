import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';

function fixture(folder, name, legacyName) {
    const control = component(folder, name);
    const values = [], legacy = [];
    control.valueChange = { emit: detail => values.push(detail) };
    if (legacyName) control[legacyName] = { emit: detail => legacy.push(detail) };
    return { control, values, legacy };
}

for (const [folder, name] of [['input', 'EUIInput'], ['textarea', 'EUITextarea']]) {
    test(`${folder}: typing, clearing, numeric stepping and external writes`, () => {
        const { control, values, legacy } = fixture(folder, name, 'change');
        const cleared = [];
        control.clear = { emit: detail => cleared.push(detail) };
        control.value = 'external';
        control.valueChanged('external');
        assert.deepEqual(values, []);
        control.onInput({ target: { value: '0.1' } });
        control.onInput({ target: { value: '0.1' } });
        control.onInput({ target: null });
        control.step = 0.2;
        control.increment();
        control.max = 0.3;
        control.increment();
        control.resetInput();
        control.resetInput();
        assert.deepEqual(values, ['0.1', '0.3', '']);
        assert.deepEqual(legacy, [{ value: '0.3' }, { value: '0.3' }]);
        assert.deepEqual(cleared, [null, null]);
        const native = { type: 'change' };
        nodes(control.render(), n => n.tag === folder)[0].props.onChange(native);
        assert.equal(legacy.at(-1), native);
        assert.deepEqual(values, ['0.1', '0.3', '']);
    });
}

for (const [folder, name] of [['dropdown', 'EUIDropdown'], ['autocomplete', 'EUIAutoComplete']]) {
    test(`${folder}: canonical selection preserves references and falsy values; clear is null`, () => {
        const { control, values, legacy } = fixture(folder, name, 'itemSelected');
        const first = { title: 'same' }, second = { title: 'same' };
        control.selectItem(first);
        control.selectItem(first);
        control.selectItem(second);
        for (const value of [0, false, '']) control.selectItem(value);
        control.handleClear();
        control.handleClear();
        assert.deepEqual(values, [first, second, 0, false, '', null]);
        assert.equal(values[0], first);
        assert.equal(values[1], second);
        assert.deepEqual(legacy, [first, first, second, 0, false, '']);
    });
}

test('autocomplete: clear invalidates a pending request and clears query without echo', async () => {
    const { control, values } = fixture('autocomplete', 'EUIAutoComplete');
    let resolve;
    control.fetchSuggestions = () => new Promise(r => { resolve = r; });
    control.selectItem('selected');
    const pending = control.onInput({ target: { value: 'query' } });
    assert.deepEqual(values, ['selected']);
    control.handleClear();
    resolve(['late']);
    await pending;
    assert.deepEqual(control.suggestions, []);
    assert.equal(control.query, '');
    assert.equal(control.fetching, false);
    assert.deepEqual(values, ['selected', null]);
});

test('dropdown: external display text changes are silent and do not imply selection', () => {
    const { control, values } = fixture('dropdown', 'EUIDropdown');
    control.defaultValue = 'Label';
    control.componentWillLoad();
    control.selectItem(0);
    control.defaultValueChanged('New label');
    control.handleClear();
    assert.deepEqual(values, [0]);
});

test('chips: add, toggle and delete publish fresh selection snapshots, not legacy events', () => {
    const { control, values, legacy } = fixture('chips', 'EUIChips', 'itemSelected');
    const li = { setAttribute() {}, classList: { add() {}, remove() {} } };
    const record = { id: 1 };
    control.selectItem(li, record);
    control.selectItem(li, 0);
    control.selectItem(li, false);
    control.selectItem(li, 0);
    control.deleteChip('absent');
    control.deleteChip(record);
    control.deleteChip(false);
    assert.deepEqual(values, [[record], [record, 0], [record, 0, false], [record, false], [false], []]);
    assert.deepEqual(legacy, []);
    assert.notEqual(values.at(-1), control.selectedChips);
    assert.equal(values[0][0], record);
    assert.notEqual(values[0], values[1]);
});

test('slider: canonical notifications use the legacy two-decimal value and suppress duplicates', () => {
    const { control, values, legacy } = fixture('slider', 'EUISlider', 'change');
    control.hostEl.querySelector = () => ({ getBoundingClientRect: () => ({ width: 100, left: 0 }) });
    control.value = 0.5;
    control.syncValue();
    for (const clientX of [50, 50.1, 60, 60.1, 120, NaN]) control.updateValueFromEvent({ clientX });
    assert.deepEqual(values, [0.6, 1]);
    assert.deepEqual(legacy, [0.5, 0.5, 0.6, 0.6, 1]);
});

test('toggle: same index, disabled options and external writes do not emit canonical events', () => {
    const { control, values, legacy } = fixture('toggle', 'EUIToggle', 'valueChanged');
    control.data = [{ text: 'A' }, { text: 'B' }, { text: 'C', disabled: true }];
    control.select(0);
    control.select(1);
    control.select(1);
    control.select(2);
    control.disabled = true;
    control.select(0);
    control.value = 0;
    assert.deepEqual(values, [1]);
    assert.deepEqual(legacy, [0, 1, 1]);
});

test('tab and paginator: canonical notifications deduplicate without suppressing legacy actions', () => {
    const tab = fixture('tab', 'EUITab', 'itemSelected');
    tab.control.data = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
    tab.control.value = 0;
    tab.control.componentWillLoad();
    tab.control.changeSelected(0);
    tab.control.changeSelected(1);
    tab.control.changeSelected(1);
    tab.control.value = 2;
    tab.control.valueChanged();
    assert.deepEqual(tab.values, [1]);
    assert.deepEqual(tab.legacy, [0, 1, 1]);
    const page = fixture('paginator', 'EUIPaginator', 'currentPage');
    page.control.totalPages = 10;
    page.control.value = 1;
    page.control.componentWillLoad();
    for (const n of [1, 2, 2, NaN, 11]) page.control.changePage(n);
    page.control.value = 4;
    page.control.nameOrTypeChanged();
    assert.deepEqual(page.values, [2]);
    assert.deepEqual(page.legacy, [1, 2, 2]);
});

test('radio group: only its own selection and actual string changes notify', () => {
    const { control, values, legacy } = fixture('radio-group', 'EUIRadioGroup', 'changed');
    const target = { tagName: 'EUI-RADIO', closest: () => control.hostEl };
    control.value = null;
    control.handleRadioSelected({ target, detail: '' });
    control.handleRadioSelected({ target, detail: '' });
    control.handleRadioSelected({ target: { ...target, closest: () => ({}) }, detail: 'nested' });
    control.handleRadioSelected({ target, detail: 'b' });
    control.value = null;
    control.selectedChanged();
    assert.deepEqual(values, ['', 'b']);
    assert.deepEqual(legacy, ['', '', 'b']);
});

test('stepper: emits requested index but remains externally managed', () => {
    const { control, values, legacy } = fixture('stepper', 'EUIStepper', 'stepSelect');
    control.value = 0;
    control.steps = ['A', 'B'];
    const steps = nodes(control.render(), withClass('bottom'));
    steps[0].props.onClick();
    steps[1].props.onClick();
    assert.equal(control.value, 0);
    assert.deepEqual(values, [1]);
    assert.deepEqual(legacy, [0, 1]);
});

test('datepicker: date selection, navigation and null clearing have separate contracts', () => {
    const { control, values, legacy } = fixture('datepicker', 'EUIDatepicker', 'dateChanged');
    control.currentDate = new Date(2026, 10, 15, 14);
    control.currentMonth = 10;
    control.currentYear = 2026;
    control.changeDay({ detail: new Date(2026, 10, 15) });
    control.changeDay({ detail: new Date(2026, 10, 16) });
    control.nextMonth();
    control.handleClear();
    control.handleClear();
    assert.equal(nodes(control.render(), n => n.tag === 'eui-input')[0].props.value, '');
    control.previousMonth();
    control.changeDay({ detail: new Date(2026, 10, 16) });
    assert.deepEqual(values, [new Date(2026, 10, 16), null, new Date(2026, 10, 16)]);
    assert.equal(legacy.length, 3);
    assert.notEqual(values[0], legacy[1]);
});

test('color picker: confirm only, no notification on discarded drafts or same color', () => {
    const { control, values, legacy } = fixture('color-picker', 'EUIColorPicker', 'changed');
    control.hex = '#FF0000';
    control.cancelColor();
    assert.deepEqual(values, []);
    control.hex = '#FF0000';
    control.confirmColor();
    control.confirmColor();
    assert.deepEqual(values, ['#FF0000']);
    assert.deepEqual(legacy, ['#FF0000', '#FF0000']);
});

test('private input and calendar view controls stop only their child canonical event', () => {
    for (const [folder, name, child] of [
        ['dropdown', 'EUIDropdown', 'eui-input'], ['autocomplete', 'EUIAutoComplete', 'eui-input'],
        ['chips', 'EUIChips', 'eui-input'], ['datepicker', 'EUIDatepicker', 'eui-input'],
        ['calendars/eui-calendar-body', 'EUICalendarHeader', 'eui-dropdown'],
    ]) {
        const control = child === 'eui-dropdown'
            ? component('calendars/eui-calendar-body/eui-calendar-header', name)
            : component(folder, name);
        const [node] = nodes(control.render(), n => n.tag === child);
        let stopped = 0;
        node.props.onValueChange({ stopPropagation: () => stopped++ });
        assert.equal(stopped, 1);
        if (folder !== 'datepicker' && child === 'eui-input') assert.equal(typeof node.props.onInput, 'function');
    }
});

test('color picker: reopening restores last confirmed color instead of a discarded draft', () => {
    const { control, values } = fixture('color-picker', 'EUIColorPicker', 'changed');
    control.hex = '#FF0000';
    control.confirmColor();
    control.hex = '#0000FF';
    control.hue = 240;
    control.saturation = 100;
    control.brightness = 100;
    control.hostEl.querySelector = () => ({ isConnected: true });
    const children = new Map();
    const popup = Object.assign(new EventTarget(), { style: {}, isConnected: true, setAttribute() {}, removeAttribute() {}, remove() {}, querySelector(selector) {
        if (!children.has(selector)) children.set(selector, Object.assign(new EventTarget(), { style: {}, setAttribute() {}, removeAttribute() {} }));
        return children.get(selector);
    }});
    const previousDocument = globalThis.document;
    globalThis.document = { createElement: () => popup, body: { appendChild() {} }, documentElement: {lang:'en'} };
    control.hostEl.ownerDocument = globalThis.document;
    try {
        control.showPopup();
        assert.equal(control.hex, '#FF0000');
        assert.equal(control.previousHex, '#FF0000');
        control.hex = '#00FF00';
        control.hue = 120;
        control.showPopup();
        assert.equal(control.previousHex, '#FF0000');
        control.cancelColor();
        assert.deepEqual(values, ['#FF0000']);
        assert.equal(control.hex, '#FF0000');
    } finally {
        control.hidePopup();
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
    }
});
