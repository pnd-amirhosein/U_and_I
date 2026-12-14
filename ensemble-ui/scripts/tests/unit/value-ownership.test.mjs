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
const tick = () => Promise.resolve();
const inputNode = control => nodes(control.render(), n => n.tag === 'eui-input')[0];

for (const [folder, name] of [['input', 'EUIInput'], ['textarea', 'EUITextarea']]) {
    test(`${folder}: controlled typing, rejection, clear, step and silent parent acceptance`, async () => {
        const { control, values, legacy } = fixture(folder, name, 'change');
        control.valueMode = 'controlled';
        control.value = '2';
        control.defaultValue = 'ignored';
        control.inputEl = { value: '2' };
        control.componentWillLoad();
        const target = { value: '3' };
        control.onInput({ target });
        assert.equal(target.value, '3', 'native event sees draft until reconciliation');
        assert.equal(control.value, '2');
        await tick();
        assert.equal(target.value, '2');
        control.increment();
        assert.deepEqual(legacy, [{ value: '3' }]);
        assert.equal(control.value, '2');
        control.resetInput();
        assert.equal(control.inputEl.value, '2');
        assert.deepEqual(values, ['3', '3', '']);
        control.value = '';
        control.valueChanged('');
        assert.equal(control.inputEl.value, '');
        assert.deepEqual(values, ['3', '3', '']);
        control.valueChange.emit = next => {
            values.push(next);
            control.value = next;
            control.valueChanged(next);
        };
        target.value = 'accepted';
        control.onInput({ target });
        await tick();
        assert.equal(target.value, 'accepted');
        assert.equal(control.value, 'accepted');
        assert.deepEqual(values, ['3', '3', '', 'accepted']);
    });

    test(`${folder}: initial default is one-time, legacy mutable updates remain compatible`, () => {
        const { control, values } = fixture(folder, name);
        control.defaultValue = 'seed';
        control.componentWillLoad();
        assert.equal(control.value, 'seed');
        control.defaultValue = 'not a reset';
        control.valueMode = 'controlled'; // fixed on initial load
        control.onInput({ target: { value: '' } });
        assert.equal(control.value, '');
        assert.deepEqual(values, ['']);
    });
}

test('checkbox: controlled state cycles request changes and restore rejected native click', async () => {
    const { control, values } = fixture('checkbox', 'EUICheckbox');
    control.hostEl.dispatchEvent = () => true;
    control.valueMode = 'controlled';
    control.value = 'partial';
    control.componentWillLoad();
    const native = { checked: true };
    nodes(control.render(), n => n.tag === 'input')[0].props.onClick({ currentTarget: native });
    await tick();
    assert.equal(native.checked, false);
    assert.equal(control.value, 'partial');
    assert.equal(control.currentIcon, 'minus');
    assert.deepEqual(values, ['true']);
    control.value = 'true';
    control.valueChanged();
    assert.equal(control.currentIcon, 'check');
    assert.deepEqual(values, ['true']);
    control.states = [];
    control.toggle();
    assert.deepEqual(values, ['true']);
});

test('checkbox: default preserves the four-state model and is not reapplied', () => {
    const { control, values } = fixture('checkbox', 'EUICheckbox');
    control.hostEl.dispatchEvent = () => true;
    control.defaultValue = 'false';
    control.componentWillLoad();
    control.defaultValue = 'null';
    control.toggle();
    assert.equal(control.value, 'partial');
    assert.deepEqual(values, ['partial']);
});

test('radio group: controlled null/empty string, native rejection and silent parent assignment', () => {
    const { control, values, legacy } = fixture('radio-group', 'EUIRadioGroup', 'changed');
    control.valueMode = 'controlled';
    control.value = null;
    control.selected = 'legacy';
    const radios = ['', 'b'].map(value => {
        const native = { checked: false };
        return { tagName: 'EUI-RADIO', value, checked: false, native,
            closest: () => control.hostEl, querySelector: () => native };
    });
    control.hostEl.querySelectorAll = () => radios;
    control.componentWillLoad();
    control.componentDidLoad();
    radios[0].native.checked = true;
    control.handleRadioSelected({ target: radios[0], detail: '' });
    assert.equal(radios[0].native.checked, false);
    assert.equal(control.value, null);
    assert.equal(control.selected, 'legacy');
    assert.deepEqual(legacy, ['']);
    assert.deepEqual(values, ['']);
    control.value = '';
    control.selectedChanged();
    assert.equal(radios[0].native.checked, true);
    assert.deepEqual(values, ['']);
});

test('toggle: controlled requests do not move the selected island until accepted', () => {
    const { control, values, legacy } = fixture('toggle', 'EUIToggle', 'valueChanged');
    control.data = [{ text: 'A' }, { text: 'B' }];
    control.hostEl.querySelectorAll = () => [{ offsetLeft: 4, offsetWidth: 40 }, { offsetLeft: 48, offsetWidth: 60 }];
    control.valueMode = 'controlled';
    control.value = 0;
    control.componentWillLoad();
    control.select(1);
    assert.equal(control.value, 0);
    assert.equal(control.islandX, 4);
    assert.deepEqual(legacy, [1]);
    assert.deepEqual(values, [1]);
    control.value = 1;
    control.moveIsland();
    assert.equal(control.islandX, 48);
    assert.deepEqual(values, [1]);
});

test('slider: default initializes once; controlled drag leaves accepted ratio unchanged', () => {
    const { control, values, legacy } = fixture('slider', 'EUISlider', 'change');
    control.valueMode = 'controlled';
    control.value = 0.25;
    control.defaultValue = 0.9;
    control.hostEl.querySelector = () => ({ getBoundingClientRect: () => ({ left: 0, width: 100 }) });
    control.componentWillLoad();
    control.updateValueFromEvent({ clientX: 75 });
    assert.equal(control.value_state, 0.25);
    assert.deepEqual(legacy, [0.75]);
    assert.deepEqual(values, [0.75]);
    control.value = 0.75;
    control.syncValue();
    assert.equal(control.value_state, 0.75);
    assert.deepEqual(values, [0.75]);
    const local = fixture('slider', 'EUISlider', 'change').control;
    local.defaultValue = 0;
    local.value = 0.7;
    local.componentWillLoad();
    assert.equal(local.value_state, 0);
});

test('tab: controlled requests and one-time uncontrolled index defaults preserve zero', () => {
    const { control, values, legacy } = fixture('tab', 'EUITab', 'itemSelected');
    control.data = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
    control.valueMode = 'controlled';
    control.value = 0;
    control.selectedTab = 2;
    control.componentWillLoad();
    control.changeSelected(1);
    assert.equal(control.currentTab, 0);
    assert.deepEqual(legacy, [1]);
    control.value = 1;
    control.valueChanged();
    assert.equal(control.currentTab, 1);
    assert.deepEqual(values, [1]);
    const local = fixture('tab', 'EUITab').control;
    local.data = control.data;
    local.selectedTab = 2;
    local.defaultValue = 0;
    local.componentWillLoad();
    local.defaultValue = 2;
    local.changeSelected(1);
    assert.equal(local.currentTab, 1);
    assert.equal(local.value, 1);
});

test('paginator: controlled request leaves both properties and page format unchanged until parent writes', () => {
    const { control, values, legacy } = fixture('paginator', 'EUIPaginator', 'currentPage');
    control.valueMode = 'controlled';
    control.value = 1;
    control.totalPages = 10;
    control.componentWillLoad();
    const previous = [...control.paginatorFormat];
    control.changePage(5);
    assert.equal(control.value, 1);
    assert.equal(control.defaultCurrentPage, 1);
    assert.deepEqual(control.paginatorFormat, previous);
    assert.deepEqual(legacy, [5]);
    control.value = 5;
    control.nameOrTypeChanged();
    assert.deepEqual(control.paginatorFormat, [1, '...', 4, 5, 6, '...', 10]);
    assert.deepEqual(values, [5]);
});

test('stepper: defaultValue opts into local state; controlled and legacy behavior stay request-only', () => {
    const { control, values, legacy } = fixture('stepper', 'EUIStepper', 'stepSelect');
    control.steps = ['A', 'B', 'C'];
    control.defaultValue = 0;
    control.currentStep = 3;
    control.componentWillLoad();
    nodes(control.render(), withClass('bottom'))[1].props.onClick();
    assert.equal(control.localValue, 1);
    assert.deepEqual(values, [1]);
    assert.deepEqual(legacy, [1]);
    control.defaultValue = 3;
    control.value = 2;
    assert.equal(control.localValue, 1);
    const parent = fixture('stepper', 'EUIStepper', 'stepSelect');
    parent.control.steps = ['A', 'B'];
    parent.control.value = 2;
    parent.control.defaultValue = 0;
    parent.control.componentWillLoad();
    nodes(parent.control.render(), withClass('bottom'))[0].props.onClick();
    assert.equal(parent.control.value, 2);
    assert.deepEqual(parent.values, [0]);
});

for (const [folder, name, defaultProp] of [
    ['dropdown', 'EUIDropdown', 'defaultSelection'], ['autocomplete', 'EUIAutoComplete', 'defaultValue'],
]) {
    test(`${folder}: controlled selection preserves identity, separates query, rejects clear and accepts external null silently`, () => {
        const { control, values, legacy } = fixture(folder, name, 'itemSelected');
        const selected = { title: 'selected' }, request = { title: 'request' };
        const input = { value: '' };
        control.hostEl.querySelector = selector => selector === 'eui-input' ? input : null;
        control.value = selected;
        control[defaultProp] = false;
        control.componentWillLoad();
        assert.equal(control.selectedItem, selected);
        assert.equal(inputNode(control).props.value, 'selected');
        control.query = 'draft';
        control.selectItem(request);
        assert.equal(control.value, selected);
        assert.equal(control.selectedItem, selected);
        assert.equal(input.value, 'selected');
        assert.equal(legacy[0], request);
        control.handleClear();
        assert.equal(input.value, 'selected');
        assert.deepEqual(values, [request, null]);
        control.value = null;
        control.selectionChanged();
        assert.equal(control.query, '');
        assert.deepEqual(values, [request, null]);
        control.value = false;
        control.selectionChanged();
        assert.equal(inputNode(control).props.value, 'false');
        control.valueChange.emit = next => { values.push(next); control.value = next; control.selectionChanged(); };
        control.selectItem(0);
        assert.equal(control.selectedItem, 0);
        assert.equal(input.value, '0');
        assert.deepEqual(values, [request, null, 0]);
    });

    test(`${folder}: falsy default selection is used once, later default/value assignments do not switch ownership`, () => {
        const { control, values } = fixture(folder, name);
        control[defaultProp] = false;
        control.componentWillLoad();
        assert.equal(control.selectedItem, false);
        control[defaultProp] = 9;
        control.value = 'later';
        control.selectionChanged();
        assert.equal(control.selectedItem, false);
        control.selectItem(0);
        assert.equal(control.selectedItem, 0);
        assert.deepEqual(values, [0]);
        control.query = 'draft';
        control.handleBlur();
        assert.equal(control.query, '0');
    });
}

test('dropdown: canonical selection takes precedence over legacy display default', () => {
    const { control, values } = fixture('dropdown', 'EUIDropdown');
    control.value = null;
    control.defaultValue = 'legacy text';
    control.defaultSelection = 4;
    control.componentWillLoad();
    control.defaultValueChanged('other text');
    assert.equal(control.query, '');
    assert.equal(control.selectedItem, null);
    assert.deepEqual(values, []);
});

test('autocomplete: external controlled selection invalidates obsolete async results', async () => {
    const { control, values } = fixture('autocomplete', 'EUIAutoComplete');
    control.value = null;
    control.componentWillLoad();
    let resolve;
    control.fetchSuggestions = () => new Promise(r => { resolve = r; });
    const pending = control.onInput({ target: { value: 'query' } });
    control.value = { title: 'external' };
    control.selectionChanged();
    resolve(['late']);
    await pending;
    assert.deepEqual(control.suggestions, []);
    assert.equal(control.query, 'external');
    assert.equal(control.fetching, false);
    assert.deepEqual(values, []);
});

test('chips: controlled arrays are copied and rejection leaves the selected items untouched', () => {
    const { control, values } = fixture('chips', 'EUIChips');
    const record = { id: 1 };
    const incoming = Object.freeze([record, 0]);
    control.value = incoming;
    control.componentWillLoad();
    assert.notEqual(control.selectedChips, incoming);
    assert.equal(control.selectedChips[0], record);
    const li = { classList: { add() { assert.fail('rejected item cannot be marked selected'); }, remove() { assert.fail('rejected item cannot be marked unselected'); } } };
    control.selectItem(li, false);
    control.deleteChip(0);
    assert.deepEqual(values, [[record, 0, false], [record]]);
    assert.deepEqual(control.selectedChips, [record, 0]);
    control.value = values[0];
    control.selectionChanged();
    assert.notEqual(control.selectedChips, values[0]);
    assert.deepEqual(control.selectedChips, [record, 0, false]);
    assert.equal(values.length, 2);
    control.value = [];
    control.selectionChanged();
    assert.deepEqual(control.selectedChips, []);
});

test('chips: uncontrolled default array is copied once, notifications are independent snapshots', () => {
    const { control, values } = fixture('chips', 'EUIChips');
    const initial = [0];
    control.defaultValue = initial;
    control.componentWillLoad();
    initial.push(1);
    control.defaultValue = [false];
    const li = { setAttribute() {}, classList: { add() {}, remove() {} } };
    control.selectItem(li, false);
    assert.deepEqual(control.selectedChips, [0, false]);
    assert.deepEqual(values, [[0, false]]);
    values[0].push('external mutation');
    assert.deepEqual(control.selectedChips, [0, false]);
});

test('datepicker: controlled date and null reconcile selection, highlight and display without echo', () => {
    const { control, values, legacy } = fixture('datepicker', 'EUIDatepicker', 'dateChanged');
    const initial = new Date(2026, 10, 15);
    control.value = initial;
    control.defaultSelection = null;
    control.componentWillLoad();
    assert.equal(control.currentDate.toDateString(), initial.toDateString());
    assert.notEqual(control.currentDate, initial);
    const requested = new Date(2026, 11, 1); // adjacent-month cell
    control.changeDay({ detail: requested });
    assert.equal(control.currentDate.toDateString(), initial.toDateString());
    assert.equal(inputNode(control).props.value, initial.toDateString());
    assert.deepEqual(values, [requested]);
    assert.deepEqual(legacy, [requested]);
    control.handleClear();
    assert.equal(control.dateCleared, false);
    assert.deepEqual(values, [requested, null]);
    control.value = null;
    control.selectionChanged();
    assert.equal(inputNode(control).props.value, '');
    const card = nodes(control.render(), n => n.tag === 'eui-month-card')[0];
    assert.equal(card.props.selectionControlled, true);
    assert.equal(card.props.selectedDate, undefined);
    control.value = requested;
    control.selectionChanged();
    assert.equal(control.currentMonth, 11);
    assert.equal(control.currentYear, 2026);
    assert.deepEqual(values, [requested, null]);
});

test('datepicker: uncontrolled null default and adjacent-month date stay independent of legacy date', () => {
    const { control, values } = fixture('datepicker', 'EUIDatepicker');
    control.date = new Date(2026, 10, 1);
    control.defaultSelection = null;
    control.componentWillLoad();
    assert.equal(inputNode(control).props.value, '');
    control.defaultSelection = new Date(2026, 9, 1);
    control.changeDay({ detail: new Date(2026, 11, 1) });
    assert.equal(control.currentMonth, 11);
    assert.equal(control.currentDate.getDate(), 1);
    assert.deepEqual(values, [new Date(2026, 11, 1)]);
});

test('month card: managed highlight follows accepted date, not rejected request; legacy remains local', () => {
    const control = component('calendars/eui-calendar-body/eui-month-card', 'EUIMonthCard');
    const events = [];
    control.dayClick = { emit: value => events.push(value) };
    control.selectionControlled = true;
    control.year = 2026;
    control.month = 10;
    control.componentWillLoad();
    assert.equal(nodes(control.render(), withClass('is-selected')).length, 0);
    const next = new Date(2026, 10, 3);
    control.onClickEvent(next);
    assert.equal(nodes(control.render(), withClass('is-selected')).length, 0);
    assert.deepEqual(events, [next]);
    control.selectedDate = next;
    control.selectedDateChanged();
    assert.equal(nodes(control.render(), withClass('is-selected')).length, 1);
    const local = component('calendars/eui-calendar-body/eui-month-card', 'EUIMonthCard');
    local.onClickEvent(next);
    assert.deepEqual(local.selectedDay, next);
    assert.notEqual(local.selectedDay, next);
});

test('color picker: controlled confirmation requests color and never commits rejected draft', () => {
    const { control, values, legacy } = fixture('color-picker', 'EUIColorPicker', 'changed');
    control.value = '#abc';
    control.defaultValue = '#FF0000';
    control.componentWillLoad();
    assert.equal(control.previousHex, '#AABBCC');
    control.hex = '#FF0000';
    control.confirmColor();
    assert.equal(control.previousHex, '#AABBCC');
    assert.deepEqual(values, ['#FF0000']);
    assert.deepEqual(legacy, ['#FF0000']);
    control.value = '#ff0000';
    control.valueChanged();
    assert.equal(control.previousHex, '#FF0000');
    control.hex = '#00FF00';
    control.cancelColor();
    assert.equal(control.hex, '#FF0000');
    assert.deepEqual(values, ['#FF0000']);
    control.value = 'invalid';
    control.valueChanged();
    assert.equal(control.previousHex, '#FF0000');
});

test('color picker: default initializes once, confirm changes local selection', () => {
    const { control, values } = fixture('color-picker', 'EUIColorPicker', 'changed');
    control.defaultValue = '#abc';
    control.componentWillLoad();
    assert.equal(control.previousHex, '#AABBCC');
    control.defaultValue = '#FFFFFF';
    control.value = '#000000';
    control.valueChanged();
    control.hex = '#FF0000';
    control.confirmColor();
    assert.equal(control.previousHex, '#FF0000');
    assert.deepEqual(values, ['#FF0000']);
});
