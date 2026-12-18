/** Framework-neutral field boundary. No registration or browser-global work at import time. */
export const fieldTags = [
    'eui-input', 'eui-textarea', 'eui-dropdown', 'eui-auto-complete', 'eui-chips',
    'eui-datepicker', 'eui-checkbox', 'eui-radio-group', 'eui-slider', 'eui-toggle', 'eui-color-picker',
] as const;
export type EuiFieldTag = typeof fieldTags[number];
export interface EuiFieldValues {
    'eui-input': string;
    'eui-textarea': string;
    'eui-dropdown': unknown;
    'eui-auto-complete': unknown;
    'eui-chips': unknown[];
    'eui-datepicker': Date | null;
    'eui-checkbox': 'null' | 'false' | 'partial' | 'true';
    'eui-radio-group': string | null;
    'eui-slider': number;
    'eui-toggle': number;
    'eui-color-picker': string;
}
export type ExplicitModeTag = 'eui-input' | 'eui-textarea' | 'eui-checkbox' | 'eui-radio-group' | 'eui-slider' | 'eui-toggle';
export function explicitMode(tag: EuiFieldTag): tag is ExplicitModeTag {
    return tag === 'eui-input' || tag === 'eui-textarea' || tag === 'eui-checkbox' || tag === 'eui-radio-group' || tag === 'eui-slider' || tag === 'eui-toggle';
}
/** An explicit empty selection is controlled, unlike undefined. Other values stay application-owned. */
export function fieldValue<T extends EuiFieldTag>(tag: T, value: EuiFieldValues[T]): EuiFieldValues[T] {
    if ((tag === 'eui-dropdown' || tag === 'eui-auto-complete') && value === undefined) return null as EuiFieldValues[T];
    return value;
}
export function isFieldValue<T extends EuiFieldTag>(tag: T, value: unknown): value is EuiFieldValues[T] {
    switch (tag) {
        case 'eui-input': case 'eui-textarea': return typeof value === 'string';
        case 'eui-dropdown': case 'eui-auto-complete': return value !== undefined;
        case 'eui-chips': return Array.isArray(value);
        case 'eui-datepicker': return value === null || (value instanceof Date && Number.isFinite(value.getTime()));
        case 'eui-checkbox': return value === 'null' || value === 'false' || value === 'partial' || value === 'true';
        case 'eui-radio-group': return value === null || typeof value === 'string';
        case 'eui-slider': return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
        case 'eui-toggle': return typeof value === 'number' && Number.isInteger(value) && value >= 0;
        case 'eui-color-picker': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
        default: return false;
    }
}
export type FieldHost = HTMLElement & { disabled?: boolean; readonly?: boolean; setFocus?: () => Promise<void> | void };
export function ownsFieldFocus(host: HTMLElement, target: EventTarget | null): boolean {
    if (!target || typeof (target as Node).nodeType !== 'number') return false;
    const node = target as Node;
    if (host === node || host.contains(node)) return true;
    return [host, ...Array.from(host.querySelectorAll<HTMLElement>('[aria-controls]'))].some(trigger => {
        if (trigger.getAttribute('aria-expanded') === 'false') return false;
        return (trigger.getAttribute('aria-controls') ?? '').split(/\s+/).some(id => !!id && !!host.ownerDocument.getElementById(id)?.contains(node));
    });
}
export interface FieldCallbacks<T extends EuiFieldTag> {
    onChange: (value: EuiFieldValues[T]) => void;
    onTouched?: () => void;
    disabled?: boolean;
}
/** Does not accept the requested value into the host: the parent decides on the next render. */
export function connectField<T extends EuiFieldTag>(tag: T, host: FieldHost, latest: () => FieldCallbacks<T>) {
    if (host.localName !== tag) throw new Error(`EUI field ref expected ${tag}, received ${host.localName}`);
    const doc = host.ownerDocument;
    let disposed = false, pending = false, focused = ownsFieldFocus(host, doc.activeElement);
    const disabled = () => !!(latest().disabled || host.disabled || host.matches(':disabled'));
    const onValue = (event: Event) => {
        if (disposed || disabled() || host.readonly || !host.isConnected || event.target !== host ||
            (event.composedPath?.()[0] ?? event.target) !== host) return;
        const detail: unknown = (event as CustomEvent<unknown>).detail;
        if (isFieldValue(tag, detail)) latest().onChange(detail);
    };
    const blur = () => {
        if (disposed || pending || !focused) return;
        pending = true;
        queueMicrotask(() => {
            pending = false;
            if (disposed || !host.isConnected || disabled()) { focused = false; return; }
            if (!focused || ownsFieldFocus(host, doc.activeElement)) return;
            focused = false;
            latest().onTouched?.();
        });
    };
    const onFocus = (event: FocusEvent) => {
        if (disposed || disabled()) { focused = false; return; }
        if (ownsFieldFocus(host, event.target)) focused = true;
        else blur();
    };
    host.addEventListener('valueChange', onValue);
    doc.addEventListener('focusin', onFocus, true);
    doc.addEventListener('focusout', blur, true);
    return {
        update() { if (disabled()) focused = false; },
        dispose() {
            if (disposed) return;
            disposed = true; focused = false;
            host.removeEventListener('valueChange', onValue);
            doc.removeEventListener('focusin', onFocus, true);
            doc.removeEventListener('focusout', blur, true);
        },
    };
}
/** Prefer existing public focus methods; otherwise focus a rendered keyboard target. */
export async function focusField(host: FieldHost | null): Promise<void> {
    if (!host?.isConnected || host.disabled || host.matches(':disabled')) return;
    if (typeof host.setFocus === 'function') { await host.setFocus(); return; }
    const selector = '[tabindex="0"]:not([aria-disabled="true"]),button:not(:disabled),input:not(:disabled):not([type="hidden"]),textarea:not(:disabled)';
    // Checkbox renders its keyboard target in an open shadow root.
    const candidates = Array.from((host.shadowRoot ?? host).querySelectorAll<HTMLElement>(selector));
    const target = candidates.find(el => el.tabIndex >= 0 && !el.closest('[hidden],[inert],[aria-disabled="true"]') && el.getClientRects().length > 0);
    target?.focus({ preventScroll: true });
}
