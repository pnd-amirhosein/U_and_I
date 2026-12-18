// Separate diagnostic entry; never imported by the production showcase.
import { StrictMode, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { EuiInput, EuiTextarea, EuiDropdown, EuiAutoComplete, EuiChips, EuiDatepicker, EuiCheckbox, EuiRadioGroup, EuiRadio, EuiSlider, EuiToggle, EuiColorPicker, EuiButton } from '@ilecy/ensemble-ui/react';
import { useEuiField } from '@ilecy/ensemble-ui/react/forms';
import type { EuiFieldTag, EuiFieldValues } from '@ilecy/ensemble-ui/react/forms';
import '@ilecy/ensemble-ui/styles.css';

const countries = [{ name: 'Germany', code: 'DE' }, { name: 'France', code: 'FR' }];
const tags = ['one', 'two'];
const date = new Date(2024, 1, 29);
const fetchSuggestions = async () => ['Alpha', 'Beta'];
const initial: EuiFieldValues = {
    'eui-input': 'seed', 'eui-textarea': 'Notes', 'eui-dropdown': countries[0],
    'eui-auto-complete': 'Alpha', 'eui-chips': tags, 'eui-datepicker': date,
    'eui-checkbox': 'false', 'eui-radio-group': 'a', 'eui-slider': .25, 'eui-toggle': 1, 'eui-color-picker': '#AABBCC',
};
const replacement: EuiFieldValues = {
    'eui-input': 'external', 'eui-textarea': 'Updated', 'eui-dropdown': countries[1],
    'eui-auto-complete': false, 'eui-chips': ['two'], 'eui-datepicker': null,
    'eui-checkbox': 'true', 'eui-radio-group': 'b', 'eui-slider': .75, 'eui-toggle': 0, 'eui-color-picker': '#112233',
};
const validation = { custom: (value: string) => value === 'accepted' || 'Accept the new value' };
const received: { tag: EuiFieldTag; value: unknown }[] = [];
const wrapperEvents: string[] = [];
let touched = 0;
let model = initial;
let focusInput: () => Promise<void> = async () => {};
let focusCheckbox: () => Promise<void> = async () => {};
function Fixture() {
    const [values, setValues] = useState(initial);
    const [disabled, setDisabled] = useState(false);
    const [accept, setAccept] = useState(false);
    function options<T extends EuiFieldTag>(tag: T) {
        return {
            value: values[tag], disabled,
            onChange: (value: EuiFieldValues[T]) => {
                received.push({ tag, value });
                if (tag !== 'eui-input' || accept) setValues(current => ({ ...current, [tag]: value }));
            },
            onTouched: () => { if (tag === 'eui-input') touched++; },
        };
    }
    const input = useEuiField('eui-input', options('eui-input'));
    const notes = useEuiField('eui-textarea', options('eui-textarea'));
    const dropdown = useEuiField('eui-dropdown', options('eui-dropdown'));
    const auto = useEuiField('eui-auto-complete', options('eui-auto-complete'));
    const chips = useEuiField('eui-chips', options('eui-chips'));
    const picker = useEuiField('eui-datepicker', options('eui-datepicker'));
    const checkbox = useEuiField('eui-checkbox', options('eui-checkbox'));
    const radio = useEuiField('eui-radio-group', options('eui-radio-group'));
    const slider = useEuiField('eui-slider', options('eui-slider'));
    const toggle = useEuiField('eui-toggle', options('eui-toggle'));
    const color = useEuiField('eui-color-picker', options('eui-color-picker'));
    useLayoutEffect(() => { model = values; focusInput = input.focus; focusCheckbox = checkbox.focus; });
    return <>
        <button id="accept" onClick={() => setAccept(true)}>Accept</button>
        <button id="replace" onClick={() => setValues(replacement)}>Replace</button>
        <button id="reset" onClick={() => setValues(initial)}>Reset model</button>
        <button id="disable" onClick={() => setDisabled(value => !value)}>Disable / enable</button>
        <form id="profile" onSubmit={event => event.preventDefault()}>
            <EuiButton disabled>Save profile</EuiButton>
            <EuiInput {...input.fieldProps} nativeAttrs={{ name: 'username' }} validation={validation} onValueChange={(event: CustomEvent<string>) => wrapperEvents.push(event.detail)} />
            <EuiTextarea {...notes.fieldProps} nativeAttrs={{ name: 'notes' }} />
            <EuiDropdown {...dropdown.fieldProps} name="country" data={countries} displayField="name" />
            <EuiAutoComplete {...auto.fieldProps} name="suggestion" fetchSuggestions={fetchSuggestions} />
            <EuiChips {...chips.fieldProps} name="tags" data={tags} />
            <EuiDatepicker {...picker.fieldProps} name="date" />
            <EuiCheckbox {...checkbox.fieldProps} name="consent" states={['false','true']} />
            <EuiRadioGroup {...radio.fieldProps} name="group"><EuiRadio value="a">First</EuiRadio><EuiRadio value="b">Second</EuiRadio></EuiRadioGroup>
            <EuiSlider {...slider.fieldProps} name="level" />
            <EuiToggle {...toggle.fieldProps} name="mode" data={[{text:'One'}, {text:'Two'}]} />
            <EuiColorPicker {...color.fieldProps} name="accent" />
        </form>
    </>;
}
const root = createRoot(document.getElementById('root')!);
const fieldTags = Object.keys(initial) as EuiFieldTag[];
type Host = HTMLElement & { value: unknown; valueMode?: string; disabled?: boolean; open?: () => Promise<void>; close?: () => Promise<void>; validate?: () => Promise<{valid:boolean}>; data?: unknown; validation?: unknown; fetchSuggestions?: unknown };
const host = (tag: EuiFieldTag) => document.querySelector<Host>(`#profile > ${tag}`)!;
const field = () => host('eui-input')?.querySelector<HTMLInputElement>('input')!;
const renderedSelectors: Record<EuiFieldTag, string> = {
    'eui-input': 'input', 'eui-textarea': 'textarea', 'eui-dropdown': 'input',
    'eui-auto-complete': 'input', 'eui-chips': 'input', 'eui-datepicker': 'input',
    'eui-checkbox': '[role=checkbox]', 'eui-radio-group': 'fieldset[role=radiogroup]',
    'eui-slider': '[role=slider]', 'eui-toggle': '[role=radiogroup]', 'eui-color-picker': '.clp .preview',
};
const mountState = () => fieldTags.map(tag => {
    const element = host(tag);
    const rendered = element?.shadowRoot ?? element;
    return { tag, registered: !!customElements.get(tag), connected: !!element?.isConnected,
        shadow: !!element?.shadowRoot, selector: renderedSelectors[tag],
        rendered: !!rendered?.querySelector(renderedSelectors[tag]) };
});
const popup = () => document.querySelector<HTMLElement>('.eui-dropdown-suggestions');
const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
function assert(condition: unknown, label: string): void { if (!condition) throw new Error(label); }
async function until(predicate: () => unknown, label: string) {
    const deadline = performance.now() + 10000;
    while (!predicate()) { if (performance.now() >= deadline) throw new Error(`Timed out: ${label}`); await settle(); }
}
const equal = (actual: unknown, expected: unknown) => JSON.stringify(actual) === JSON.stringify(expected);
const click = (id: string) => flushSync(() => document.getElementById(id)!.click());
const edit = (value: string) => { field().value = value; field().dispatchEvent(new InputEvent('input', { bubbles: true, composed: true })); };
const request = (target: EventTarget, detail: unknown) => target.dispatchEvent(new CustomEvent('valueChange', { detail, bubbles: true, composed: true }));
const form = () => new FormData(document.querySelector<HTMLFormElement>('#profile')!);
const matchesModel = (values: EuiFieldValues) => fieldTags.every(tag => equal(host(tag)?.value, values[tag]));
const checks: string[] = [];
let stage = 'mount';
async function run() {
    try {
        flushSync(() => root.render(<StrictMode><Fixture /></StrictMode>));
        await until(() => mountState().every(item => item.registered && item.connected && item.rendered) && !!field() && !!document.querySelector('#profile > eui-button button'), stage);
        await until(() => matchesModel(initial) && field().value === 'seed', 'initial model');
        assert(host('eui-dropdown').data === countries && host('eui-dropdown').value === countries[0], 'complex object identity');
        assert(host('eui-auto-complete').fetchSuggestions === fetchSuggestions && host('eui-input').validation === validation, 'callback property identity');
        assert(host('eui-datepicker').value instanceof Date, 'Date value not stringified');
        assert(document.querySelector<HTMLButtonElement>('#profile > eui-button button')?.disabled, 'disabled wrapper button');
        assert(document.querySelector('#profile > eui-button button')?.textContent?.trim() === 'Save profile', 'slot projection');
        assert(form().get('username') === 'seed' && form().get('country') === JSON.stringify(countries[0]) && form().get('date') === '2024-02-29', 'native FormData');
        checks.push(stage);
        stage = 'controlled text, focus and exactly-once events';
        await focusInput(); assert(document.activeElement === field(), 'imperative input focus');
        edit('rejected'); await settle(); assert(field().value === 'seed' && model['eui-input'] === 'seed', 'rejected draft');
        assert(received.length === 1 && received[0].value === 'rejected', 'one rejected event');
        document.getElementById('accept')!.focus(); await settle(); assert(touched === 1, 'focus exit');
        click('accept'); edit('accepted'); await until(() => field().value === 'accepted' && model['eui-input'] === 'accepted', 'accepted edit');
        assert(received.length === 2 && form().get('username') === 'accepted', 'one accepted event and form data');
        assert(equal(wrapperEvents, ['rejected','accepted']), 'generated wrapper event mapping delivered both requests once');
        assert((await host('eui-input').validate?.())?.valid, 'validation through native method');
        await focusCheckbox();
        const checkbox = host('eui-checkbox');
        assert(document.activeElement === checkbox && checkbox.shadowRoot?.activeElement?.matches('[role=checkbox]'), 'imperative checkbox shadow focus');
        checks.push(stage);
        stage = 'selection object, popup and nested event filtering';
        const dropdown = host('eui-dropdown');
        assert(typeof dropdown.open === 'function' && typeof dropdown.close === 'function', 'imperative popup ref methods');
        await dropdown.open?.(); await until(() => !!popup(), 'first popup');
        await dropdown.close?.(); await until(() => !popup(), 'explicit close');
        await dropdown.open?.(); await until(() => popup()?.querySelectorAll('[role=option]').length === 2 && getComputedStyle(popup()!).visibility === 'visible', 'dropdown open');
        request(dropdown.querySelector('input')!, 'nested'); await settle(); assert(received.length === 2, 'nested editor event ignored');
        (popup()!.querySelectorAll<HTMLElement>('[role=option]')[1]).click();
        await until(() => model['eui-dropdown'] === countries[1] && dropdown.value === countries[1] && !popup(), 'selected object accepted');
        assert(received.length === 3 && received[2].value === countries[1], 'selection delivered exactly once');
        checks.push(stage);
        stage = 'all eleven domain event boundaries, external writes and reset';
        click('reset'); await until(() => matchesModel(initial), 'reset before requests');
        const start = received.length;
        for (const tag of fieldTags) request(host(tag), replacement[tag]);
        await until(() => matchesModel(replacement), 'eleven accepted domain requests');
        assert(received.length === start + fieldTags.length, 'all requests exactly once');
        click('reset'); await until(() => matchesModel(initial), 'reset model');
        click('replace'); await until(() => matchesModel(replacement), 'external model replacement');
        assert(received.length === start + fieldTags.length, 'external writes silent');
        checks.push(stage);
        stage = 'disabled fields and StrictMode teardown';
        click('disable'); await until(() => fieldTags.every(tag => host(tag).disabled) && field().disabled, 'disabled props');
        for (const tag of fieldTags) request(host(tag), initial[tag]);
        await settle(); assert(matchesModel(replacement) && received.length === start + fieldTags.length, 'disabled requests ignored');
        click('disable'); await until(() => fieldTags.every(tag => !host(tag).disabled) && !field().disabled, 'enabled props');
        await dropdown.open?.(); await until(() => !!popup(), 'popup before teardown');
        const detached = popup()!;
        flushSync(() => root.unmount()); await until(() => !dropdown.isConnected && !detached.isConnected && !popup(), 'unmount removes portal');
        request(dropdown, countries[0]); await settle(); assert(received.length === start + fieldTags.length, 'detached listeners removed');
        checks.push(stage);
        return { passed: true, checks, fields: fieldTags.length };
    } catch (error) {
        return { passed: false, checks, stage, error: String(error), mountState: mountState(), body: document.body.innerHTML.slice(0, 2500) };
    }
}
// Start only when the isolated browser diagnostic requests it.
Object.assign(window, { runEuiReactContracts: run });
