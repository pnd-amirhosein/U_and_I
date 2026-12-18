import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass, evaluateSource, root } from '../helpers/component-source.mjs';
import { resolve } from 'node:path';

const native = (control, tag) => nodes(control.render(), node => node.tag === tag)[0];
const fail = () => assert.fail('A locked action must not emit a value or legacy change event');
const emit = { emit: fail };
const prevent = () => ({ prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } });
function overlay() { return { removed: false, remove() { this.removed = true; } }; }
function controlFixture(folder, name, legacy) {
    const control = component(folder, name);
    control.valueChange = emit;
    if (legacy) control[legacy] = emit;
    return control;
}

test('native boolean flag aliases preserve presence semantics and leave unrelated attributes intact', () => {
    const { nativeFlag, withoutInteractionFlags } = evaluateSource(resolve(root, 'packages/core/utils/helpers/interaction.ts'), fail);
    const attrs = Object.freeze({ DISABLED: '', readOnly: 'false', loading: false, name: 'email', 'aria-label': 'Email' });
    assert.equal(nativeFlag(attrs, 'disabled'), true);
    assert.equal(nativeFlag(attrs, 'readonly'), true);
    for (const value of [false, null, undefined]) assert.equal(nativeFlag({ disabled: value }, 'disabled'), false);
    assert.equal(nativeFlag(undefined, 'disabled'), false);
    assert.deepEqual(withoutInteractionFlags(attrs), { name: 'email', 'aria-label': 'Email' });
});

test('button: loading and disabled prevent activation and preserve unrelated native attributes', () => {
    const control = component('button', 'EUIButton');
    control.nativeAttrs = { disabled: false, type: 'submit', 'aria-busy': 'false' };
    control.loading = true;
    let button = native(control, 'button');
    assert.equal(button.props.disabled, true);
    assert.equal(button.props.type, 'submit');
    assert.equal(button.props['aria-busy'], 'true');
    assert.equal(nodes(button, n => n.props.class === 'eui-button-loading').length, 1);
    let e = prevent(); control.preventLockedActivation(e);
    assert.equal(e.prevented, true); assert.equal(e.stopped, true);
    control.loading = false; control.disabled = true;
    assert.equal(native(control, 'button').props.disabled, true);
    e = prevent(); control.preventLockedActivation(e); assert.equal(e.stopped, true);
    control.disabled = false;
    button = native(control, 'button');
    assert.equal(button.props.disabled, false); assert.equal(button.props['aria-busy'], 'false');
    e = prevent(); control.preventLockedActivation(e); assert.equal(e.stopped, false);
    control.nativeAttrs = { disabled: '' }; assert.equal(native(control, 'button').props.disabled, true);
});

for (const [folder, name] of [['input', 'EUIInput'], ['textarea', 'EUITextarea']]) {
    test(`${folder}: disabled/readonly prevent custom clear, step and native edits; external updates stay silent`, () => {
        const control = controlFixture(folder, name, 'change');
        control.clear = emit;
        control.value = '2'; control.type = 'number'; control.componentWillLoad();
        const staleClear = nodes(control.render(), withClass('clear-button'))[0].props.onClick;
        const staleStep = nodes(control.render(), withClass('number-up'))[0].props.onClick;
        for (const flag of ['disabled', 'readonly']) {
            control[flag] = true;
            const el = native(control, folder);
            assert.equal(el.props[flag === 'readonly' ? 'readOnly' : 'disabled'], true);
            assert.equal(nodes(control.render(), withClass('clear-button')).length, 0);
            assert.equal(nodes(control.render(), withClass('number-controls')).length, 0);
            staleClear(); staleStep(); control.decrement();
            const target = { value: '999' }; control.onInput({ target });
            assert.equal(target.value, '2'); assert.equal(control.value, '2');
            el.props.onChange({});
            control[flag] = false;
        }
        control.disabled = true; control.value = 'external'; control.valueChanged(control.value);
        assert.equal(native(control, folder).props.value, 'external');
    });
    test(`${folder}: native flags cannot override a true lock, loading remains editable`, () => {
        const control = component(folder, name);
        control.value = 'original'; control.type = 'password'; control.loading = true;
        control.nativeAttrs = { disabled: false, readOnly: '', name: 'field' };
        let el = native(control, folder);
        assert.equal(el.props.readOnly, true); assert.equal(el.props.disabled, false);
        assert.equal(el.props.name, 'field'); assert.equal(el.props['aria-busy'], 'true');
        assert.equal(nodes(control.render(), withClass('eui-text-loading')).length, 1);
        const toggle = nodes(control.render(), n => n.props.name === 'eye')[0].props.onClick;
        toggle(); assert.equal(control.passwordVisible, true);
        control.disabled = true; toggle(); assert.equal(control.passwordVisible, true);
        assert.equal(native(control, folder).props.disabled, true);
        control.disabled = false; control.nativeAttrs = undefined;
        const changes = []; control.valueChange = { emit: v => changes.push(v) };
        control.onInput({ target: { value: 'typed while loading' } });
        assert.equal(control.value, 'typed while loading'); assert.deepEqual(changes, ['typed while loading']);
    });
}

test('checkbox: locked native clicks and keyboard cycles cannot change a four-state value', () => {
    const control = controlFixture('checkbox', 'EUICheckbox');
    control.value = 'partial'; control.componentWillLoad(); control.hostEl.dispatchEvent = fail;
    for (const flag of ['disabled', 'readonly']) {
        control[flag] = true;
        const input = native(control, 'input'); const label = native(control, 'label');
        assert.equal(input.props.disabled, flag === 'disabled');
        assert.equal(label.props.tabindex, flag === 'disabled' ? -1 : 0);
        const click = prevent(); input.props.onClick(click); assert.equal(click.prevented, true);
        const key = Object.assign(prevent(), { key: ' ' }); label.props.onKeyDown(key);
        assert.equal(key.prevented, true); control.toggle(); assert.equal(control.value, 'partial');
        control[flag] = false;
    }
    control.disabled = true; control.value = 'true'; control.valueChanged(); assert.equal(control.currentIcon, 'check');
});

test('radio group: native fieldset disables descendants without overwriting individual disabled properties', () => {
    const control = controlFixture('radio-group', 'EUIRadioGroup', 'changed');
    const radios = ['a', 'b'].map((value, i) => ({ tagName: 'EUI-RADIO', value, disabled: i === 1, checked: i === 0,
        input: { checked: i === 0 }, closest: () => control.hostEl, querySelector() { return this.input; } }));
    control.hostEl.querySelectorAll = () => radios;
    control.disabled = true;
    assert.equal(native(control, 'fieldset').props.disabled, true);
    radios[0].input.checked = false; radios[1].input.checked = true;
    control.handleRadioSelected({ target: radios[1], detail: 'b' });
    assert.equal(radios[0].input.checked, true); assert.equal(radios[1].input.checked, false);
    control.disabled = false; control.readonly = true;
    assert.equal(native(control, 'fieldset').props.disabled, false);
    control.handleRadioSelected({ target: radios[1], detail: 'b' });
    assert.deepEqual(radios.map(r => r.disabled), [false, true]);
    control.value = 'b'; control.selectedChanged(); assert.equal(radios[1].checked, true);
});

test('radio: own and nearest group locks prevent native mouse/keyboard activation', () => {
    const control = component('radio-group/radio', 'EUIRadio');
    const group = { readonly: false, disabled: false }; control.hostEl.closest = () => group;
    control.selected = emit; control.checked = false;
    const input = native(control, 'input');
    for (const [target, flag] of [[control, 'readonly'], [control, 'disabled'], [group, 'readonly'], [group, 'disabled']]) {
        target[flag] = true;
        const click = prevent(); input.props.onClick(click); assert.equal(click.prevented, true);
        const key = Object.assign(prevent(), { key: 'ArrowRight' }); input.props.onKeyDown(key); assert.equal(key.prevented, true);
        const currentTarget = { checked: true }; input.props.onChange({ currentTarget }); assert.equal(currentTarget.checked, false);
        target[flag] = false;
    }
    control.nativeAttrs = { disabled: '' }; assert.equal(native(control, 'input').props.disabled, true);
});

for (const [folder, name, legacy, invoke, setup] of [
    ['toggle', 'EUIToggle', 'valueChanged', c => c.select(1), c => { c.data = [{ text: 'a' }, { text: 'b' }]; }],
    ['tab', 'EUITab', 'itemSelected', c => c.changeSelected(1), c => { c.data = [{ title: 'a' }, { title: 'b' }]; }],
    ['paginator', 'EUIPaginator', 'currentPage', c => { c.changePage(2); c.next(1); }, c => { c.totalPages = 5; }],
    ['stepper', 'EUIStepper', 'stepSelect', c => nodes(c.render(), withClass('bottom'))[1].props.onClick(), c => { c.steps = ['a', 'b']; c.defaultValue = 0; }],
]) {
    test(`${folder}: both interaction locks suppress legacy and canonical user notifications`, () => {
        const control = controlFixture(folder, name, legacy); setup(control); control.componentWillLoad();
        const previous = [control.value, control.currentTab, control.localValue, control.defaultCurrentPage];
        for (const flag of ['disabled', 'readonly']) {
            control[flag] = true; invoke(control); control[flag] = false;
        }
        assert.deepEqual([control.value, control.currentTab, control.localValue, control.defaultCurrentPage], previous);
    });
}

test('slider: becoming locked aborts drag listeners and prevents stale pointer updates', () => {
    const control = controlFixture('slider', 'EUISlider', 'change');
    control.value = .4; control.componentWillLoad();
    control.hostEl.querySelector = () => ({ getBoundingClientRect: () => ({ left: 0, width: 100 }) });
    const signal = control.dragScope.reset(); control.dragging = true;
    control.readonly = true; control.interactionChanged();
    assert.equal(signal.aborted, true); assert.equal(control.dragging, false);
    control.onPointerDown({ clientX: 80, button: 0, isPrimary: true }); control.updateValueFromEvent({ clientX: 80 });
    assert.equal(control.value_state, .4);
    control.value = .8; control.syncValue(); assert.equal(control.value_state, .8);
});

test('dropdown: disabling closes body-mounted suggestions and preserves accepted selection', async () => {
    const control = controlFixture('dropdown', 'EUIDropdown', 'itemSelected');
    control.defaultSelection = 0; control.componentWillLoad();
    const popup = overlay(); control.dropdownEl = popup; control.isOpen = true;
    const signal = control.positionScope.reset(); control.query = 'draft'; control.suggestions = [1];
    control.disabled = true; control.interactionChanged();
    assert.equal(popup.removed, true); assert.equal(signal.aborted, true); assert.equal(control.query, '0');
    control.openCloseDropdown(); control.selectItem(1); control.handleClear(); await control.onInput({ target: { value: 'typed' } });
    assert.equal(control.dropdownEl, null); assert.equal(control.selectedItem, 0);
    assert.equal(native(control, 'eui-input').props.disabled, true);
    control.disabled = false; control.readonly = true; control.selectItem(false);
    assert.equal(native(control, 'eui-input').props.readonly, true); assert.equal(control.selectedItem, 0);
});

test('autocomplete: external loading is non-blocking, locking invalidates in-flight results', async () => {
    const control = controlFixture('autocomplete', 'EUIAutoComplete', 'itemSelected');
    control.defaultValue = 'chosen'; control.componentWillLoad(); control.loading = true;
    let finish; control.fetchSuggestions = () => new Promise(resolve => { finish = resolve; });
    const pending = control.onInput({ target: { value: 'query' } });
    assert.equal(control.fetching, true); assert.equal(control.query, 'query');
    assert.equal(native(control, 'eui-input').props.loading, true);
    const popup = overlay(); control.dropdownEl = popup;
    control.readonly = true; control.interactionChanged();
    assert.equal(popup.removed, true); assert.equal(control.fetching, false); assert.equal(control.query, 'chosen');
    finish(['obsolete']); await pending;
    assert.deepEqual(control.suggestions, []); assert.equal(control.dropdownEl, null);
    control.selectItem('ignored'); control.handleClear(); assert.equal(control.selectedItem, 'chosen');
    assert.equal(native(control, 'eui-input').props.loading, true, 'external loading remains independently owned');
    control.loading = false; control.readonly = false;
    assert.equal(native(control, 'eui-input').props.loading, false);
    let count = 0; control.fetchSuggestions = async () => { count++; return []; };
    await control.onInput({ target: { value: 'resumed' } }); assert.equal(count, 1);
});

test('chips: disabling disposes both detached menus; readonly allows reading hidden selections but not deleting', async () => {
    const control = controlFixture('chips', 'EUIChips');
    control.defaultValue = [0, false]; control.componentWillLoad();
    const popup = overlay(), counter = overlay(); control.chipsEl = popup; control.chipsMenuEl = counter;
    const suggestionSignal = control.suggestionsScope.reset(), counterSignal = control.menuScope.reset();
    control.typingMode = true; control.disabled = true; control.interactionChanged();
    assert.equal(popup.removed && counter.removed, true); assert.equal(suggestionSignal.aborted && counterSignal.aborted, true);
    assert.equal(control.typingMode, false);
    control.openCloseDropDownMenu(); control.openCloseChipsMenu(); control.deleteChip(0); control.typingModeEnabled();
    assert.equal(control.isDropdownOpen, false); assert.equal(control.isChipsMenuOpen, false);
    assert.deepEqual(control.selectedChips, [0, false]);
    control.disabled = false; control.readonly = true;
    let menuOpened = false; control.renderChipsMenu = () => { menuOpened = true; };
    control.openCloseChipsMenu(); assert.equal(menuOpened, true);
    control.deleteChip(false); control.selectItem({}, 1); await control.onInput({ target: { value: 'ignored' } });
    assert.deepEqual(control.selectedChips, [0, false]);
    assert.equal(nodes(control.render(), n => n.props.name === 'x-mark').length, 0);
});

test('datepicker: locking restores popup placement and prevents date selection, clear and navigation', () => {
    const control = controlFixture('datepicker', 'EUIDatepicker', 'dateChanged');
    control.defaultSelection = new Date(2026, 10, 19); control.componentWillLoad();
    const current = control.currentDate.getTime(), month = control.currentMonth;
    const popup = { ...overlay(), style: {} }; const parent = { insertBefore(node) { assert.equal(node, popup); } };
    control.datepickerEl = popup; control.popupParent = parent; control.isOpen = true;
    const signal = control.positionScope.reset(); control.readonly = true; control.interactionChanged();
    assert.equal(signal.aborted, true); assert.equal(popup.style.display, 'none'); assert.equal(control.datepickerEl, null);
    control.openCloseDatepicker(); control.changeDay({ detail: new Date(2026, 10, 20) }); control.nextMonth(); control.handleClear();
    assert.equal(control.currentDate.getTime(), current); assert.equal(control.currentMonth, month); assert.equal(control.dateCleared, false);
    assert.equal(native(control, 'eui-input').props.readonly, true);
    control.loading = true; assert.equal(native(control, 'eui-input').props.loading, true);
});

test('color picker: state lock closes popup and discards draft; readonly permits copy but cannot confirm', async () => {
    const control = controlFixture('color-picker', 'EUIColorPicker', 'changed');
    control.defaultValue = '#0066FF'; control.componentWillLoad(); control.hex = '#FF0000';
    const popup = overlay(); control.popupEl = popup;
    const signal = control.dragScope.reset(); control.disabled = true; control.interactionChanged();
    assert.equal(popup.removed, true); assert.equal(signal.aborted, true); assert.equal(control.hex, '#0066FF');
    control.showPopup(); control.confirmColor(); await control.copyToClipboard(); assert.equal(control.copyClicked, false);
    control.disabled = false; control.readonly = true; control.confirmColor(); control.showPopup();
    assert.equal(control.previousHex, '#0066FF'); assert.equal(control.popupEl, null);
    // Replace the browser clipboard in the isolated fixture, restore it afterwards.
    const descriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, 'clipboard');
    const copied = [];
    Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: { writeText: async value => copied.push(value) } });
    try {
        await control.copyToClipboard(); assert.deepEqual(copied, ['#0066FF']);
        control.disabled = true; control.interactionChanged(); assert.equal(control.copyClicked, false);
    } finally {
        if (descriptor) Object.defineProperty(globalThis.navigator, 'clipboard', descriptor);
        else delete globalThis.navigator.clipboard;
        control.copyScope.clear();
    }
});
