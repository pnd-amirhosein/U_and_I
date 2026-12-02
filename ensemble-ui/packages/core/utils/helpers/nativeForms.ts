/** Domain values, not the visible query or formatting, own compound submissions. */
export function withoutFormAttributes(attrs: Record<string, unknown> | undefined): Record<string, unknown> {
    const owned = new Set(['name', 'form', 'required', 'pattern', 'minlength', 'maxlength', 'min', 'max', 'step']);
    return Object.fromEntries(Object.entries(attrs ?? {}).filter(([key]) => !owned.has(key.toLowerCase())));
}

export function formScalar(value: unknown): string | null {
    if (value == null) return null;
    if (value instanceof Date) {
        if (!Number.isFinite(value.getTime())) return null;
        // Calendar dates are local civil dates, not UTC timestamps.
        const year = String(value.getFullYear()).padStart(4, '0');
        return `${year}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    }
    if (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new TypeError('Non-finite form value');
        return String(value);
    }
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new TypeError('Unsupported form value');
    return serialized;
}

const legacyOwners = new WeakMap<HTMLElement, string>();
const nativeAttribute = (attrs: Record<string, unknown> | undefined, key: string): string | undefined => {
    const value = Object.entries(attrs ?? {}).find(([name]) => name.toLowerCase() === key)?.[1];
    return typeof value === 'string' ? value : undefined;
};

/** Promote the legacy explicit form ID only when the host has no consumer-owned ID. */
function syncLegacyFormOwner(host: HTMLElement, attrs: Record<string, unknown> | undefined, explicit?: string) {
    const owned = legacyOwners.get(host);
    const current = host.getAttribute('form');
    const requested = nativeAttribute(attrs, 'form');
    if ((current !== null && current !== owned) || (explicit !== undefined && explicit !== owned)) {
        legacyOwners.delete(host);
        return;
    }
    if (requested !== undefined) {
        legacyOwners.set(host, requested);
        if (current !== requested) host.setAttribute('form', requested);
    } else if (owned !== undefined) {
        legacyOwners.delete(host);
        if (current === owned) host.removeAttribute('form');
    }
}

/** A FACE can submit repeated names without creating successful nested fields. */
export function syncCompoundForm(internals: ElementInternals | undefined, host: HTMLElement,
    nativeAttrs: Record<string, unknown> | undefined, value: unknown, required: boolean,
    disabled: boolean, readonly: boolean, multiple = false, anchor?: HTMLElement | null,
    explicitName?: string, explicitForm?: string): void {
    if (!internals || typeof internals.setFormValue !== 'function' || typeof internals.setValidity !== 'function') return; // source fixtures and SSR
    syncLegacyFormOwner(host, nativeAttrs, explicitForm);
    const name = explicitName ?? host.getAttribute('name') ?? nativeAttribute(nativeAttrs, 'name') ?? '';
    const validity = (flags: ValidityStateFlags, message?: string) => {
        if (message) internals.setValidity(flags, message, anchor ?? undefined);
        else internals.setValidity(flags);
        // Internals provide default semantics without overriding consumer ARIA.
        internals.ariaRequired = required ? 'true' : null;
        internals.ariaInvalid = message ? 'true' : null;
    };
    if (disabled) { internals.setFormValue(null); validity({}); return; }
    let values: string[];
    try {
        values = (multiple && Array.isArray(value) ? value : [value]).map(formScalar).filter((v): v is string => v !== null);
    } catch {
        internals.setFormValue(null);
        if (readonly) validity({});
        else validity({ customError: true }, 'The selected value cannot be serialized.');
        return;
    }
    if (!name || !values.length) internals.setFormValue(null);
    else if (!multiple && host.getAttribute('name') === name) internals.setFormValue(values[0]);
    else {
        const entries = new FormData();
        values.forEach(v => entries.append(name, v));
        internals.setFormValue(entries);
    }
    if (!readonly && required && !values.some(v => v !== '')) {
        validity({ valueMissing: true }, 'Please select a value.');
    } else validity({});
}

/** Respect native disabled fieldsets, including the first legend exemption. */
export function disabledByFieldset(host: HTMLElement): boolean {
    for (let parent = host.parentElement; parent; parent = parent.parentElement) {
        if (parent.tagName !== 'FIELDSET' || !(parent as HTMLFieldSetElement).disabled) continue;
        const legend = Array.from(parent.children).find(child => child.tagName === 'LEGEND');
        if (!legend?.contains(host)) return true;
    }
    return false;
}

/** Native text controls retain their real form owner, validation and submission.
 * Reset is cancellable and the browser restores the DOM before we reconcile it.
 * Listen on the root rather than caching a potentially stale explicit form owner. */
export class NativeResetBridge {
    private root?: Document | ShadowRoot;
    private field?: HTMLInputElement | HTMLTextAreaElement;
    private reset?: () => void;
    private onReset = (event: Event) => {
        const field = this.field;
        if (!field || field.form !== event.target) return;
        queueMicrotask(() => {
            if (!event.defaultPrevented && this.field === field && field.isConnected) this.reset?.();
        });
    };
    sync(field: HTMLInputElement | HTMLTextAreaElement | undefined, reset: () => void) {
        if (!field?.getRootNode) return;
        const root = field.getRootNode() as Document | ShadowRoot;
        if (this.root !== root) {
            this.clear();
            root.addEventListener('reset', this.onReset, true);
            this.root = root;
        }
        this.field = field;
        this.reset = reset;
    }
    clear() {
        this.root?.removeEventListener('reset', this.onReset, true);
        this.root = undefined; this.field = undefined; this.reset = undefined;
    }
}
