import { choiceKeyIndex, isRtl } from './keyboard';
import { nativeFlag } from './interaction';

type RadioHost = HTMLElement & { checked?: boolean; disabled?: boolean; readonly?: boolean; nativeAttrs?: Record<string, unknown> };
export function ownedRadioInputs(group: HTMLElement) {
    return Array.from(group.querySelectorAll<RadioHost>('eui-radio')).filter(radio => radio.closest<HTMLElement>('eui-radio-group') === group)
        .flatMap(radio => {
            const input = radio.querySelector<HTMLInputElement>('input[type="radio"]');
            return input ? [{ radio, input }] : [];
        });
}

export function syncRadioTabStops(group: HTMLElement) {
    const entries = ownedRadioInputs(group);
    const enabled = entries.filter(({ radio, input }) => !radio.disabled && !nativeFlag(radio.nativeAttrs, 'disabled') && !input.disabled && !input.matches?.(':disabled'));
    const target = enabled.find(({ radio }) => radio.checked) ?? enabled[0];
    for (const entry of entries) {
        const next = entry === target ? 0 : -1;
        // Set the explicit attribute on first use, then avoid identical writes.
        if (entry.input.tabIndex !== next || entry.input.getAttribute?.('tabindex') === null) entry.input.tabIndex = next;
    }
}

export function radioGroupKey(group: HTMLElement, event: KeyboardEvent) {
    const entries = ownedRadioInputs(group);
    const current = entries.findIndex(({ input }) => input === event.currentTarget);
    if (current < 0) return;
    const enabled = entries.flatMap(({ radio, input }, index) => radio.disabled || radio.readonly || nativeFlag(radio.nativeAttrs, 'disabled') || nativeFlag(radio.nativeAttrs, 'readonly') || input.disabled || input.matches(':disabled') ? [] : [index]);
    const next = choiceKeyIndex(event.key, current, enabled, isRtl(entries[current].input));
    if (next === undefined) return;
    event.preventDefault();
    const target = entries[next].input;
    target.focus();
    if (next !== current) target.click();
}
