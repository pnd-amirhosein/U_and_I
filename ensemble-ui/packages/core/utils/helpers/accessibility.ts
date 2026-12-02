import { CleanupScope } from './lifecycle';

let nextId = 0;
const identities = new WeakMap<HTMLElement, Map<string, string>>();
const compositeTags = 'eui-dropdown, eui-auto-complete, eui-chips, eui-datepicker';

type Attributes = Record<string, unknown>;

/** Keep public host IDs intact; allocate stable IDs within the current tree. */
export function accessibleId(host: HTMLElement, purpose: string): string {
    let ids = identities.get(host);
    if (!ids) identities.set(host, ids = new Map());
    let id = ids.get(purpose);
    if (!id) {
        const root = host.getRootNode?.() as Document | ShadowRoot | undefined;
        do { id = `eui-a11y-${purpose}-${++nextId}`; }
        while (root?.getElementById?.(id));
        ids.set(purpose, id);
    }
    return id;
}

export function joinIdRefs(...values: unknown[]): string | undefined {
    const ids = new Set(values.flatMap(value => typeof value === 'string' ? value.trim().split(/\s+/).filter(Boolean) : []));
    return ids.size ? [...ids].join(' ') : undefined;
}

/** The nested EUI Input is not a second owner of the selector's public ID. */
export function withoutId(attrs: Attributes | undefined): Attributes {
    return Object.fromEntries(Object.entries(attrs ?? {}).filter(([key]) => key.toLowerCase() !== 'id'));
}

export function nativeFieldAttributes(host: HTMLElement, attrs: Attributes, nativeAttrs: Attributes, description?: string): Attributes {
    const merged = { ...attrs, ...nativeAttrs };
    const requested = nativeAttrs.id;
    const root = host.getRootNode?.() as Document | ShadowRoot | undefined;
    const existing = typeof requested === 'string' ? root?.getElementById?.(requested) : null;
    // An explicit ID may already belong to this field on a subsequent render.
    const ownsField = existing && existing === host.querySelector?.('input, textarea');
    const id = typeof requested === 'string' && requested.trim() && !/\s/.test(requested) && requested !== host.id && (!existing || ownsField)
        ? requested : accessibleId(host, 'field');
    return { ...withoutId(merged), id, 'aria-describedby': joinIdRefs(merged['aria-describedby'], description) };
}

function labelOwners(host: HTMLElement): HTMLElement[] {
    const outer = host.parentElement?.closest<HTMLElement>(compositeTags);
    return outer?.querySelector('eui-input') === host ? [host, outer] : [host];
}

function hostLabels(host: HTMLElement): HTMLLabelElement[] {
    const root = host.getRootNode?.() as Document | ShadowRoot | undefined;
    if (!root?.querySelectorAll) return [];
    const owners = labelOwners(host);
    const ids = owners.map(owner => owner.id).filter(id => id && owners.includes(root.getElementById(id) as HTMLElement));
    const explicit = ids.length ? Array.from(root.querySelectorAll<HTMLLabelElement>('label[for]')).filter(label => ids.includes(label.htmlFor) && (!label.control || owners.includes(label.control as HTMLElement))) : [];
    const wrapping = owners.map(owner => owner.closest?.<HTMLLabelElement>('label:not([for])'))
        .filter((label): label is HTMLLabelElement => !!label && !!label.control && owners.includes(label.control as HTMLElement));
    return [...new Set([...explicit, ...wrapping])];
}

/** Bridge external labels targeting a non-labelable custom host. Native field
 * labels still work normally when consumers specify nativeAttrs.id. No host ID
 * is moved and no document-wide observer is installed. */
export class FieldLabelBridge {
    private scope = new CleanupScope();
    private last?: { target: HTMLElement; labels: HTMLLabelElement[]; signature: string };
    private activate?: () => void;
    private owned: Array<{ target: HTMLElement; name: string; value: string; previous: string | null }> = [];

    clear(): void {
        this.scope.clear();
        this.last = undefined;
        this.activate = undefined;
        for (const owned of this.owned.reverse()) {
            if (owned.target.getAttribute(owned.name) !== owned.value) continue;
            if (owned.previous === null) owned.target.removeAttribute(owned.name);
            else owned.target.setAttribute(owned.name, owned.previous);
        }
        this.owned = [];
    }

    sync(host: HTMLElement, target: HTMLElement | null | undefined, activate: () => void, shadow = false): void {
        if (!host.isConnected || !target?.isConnected) { this.clear(); return; }
        const labels = hostLabels(host);
        if (shadow) {
            const wrapping = host.closest<HTMLLabelElement>('label:not([for])');
            if (wrapping && (!wrapping.control || wrapping.control === host)) labels.push(wrapping);
        }
        const nativeLabels = shadow ? [] : Array.from((target as HTMLInputElement | HTMLTextAreaElement).labels ?? []);
        const allLabels = [...new Set([...labels, ...nativeLabels])];
        const root = host.getRootNode?.() as Document | ShadowRoot | undefined;
        const signature = () => JSON.stringify([
            ...['aria-labelledby', 'aria-label', 'aria-describedby', 'aria-description'].map(name => target.getAttribute(name)),
            ...allLabels.map(label => [label.id, label.textContent]),
            ...(shadow ? ['aria-labelledby', 'aria-describedby'].flatMap(name =>
                (target.getAttribute(name)?.trim().split(/\s+/) ?? []).map(id =>
                    (target.getRootNode() as ShadowRoot).getElementById?.(id)?.textContent ?? root?.getElementById(id)?.textContent)) : []),
        ]);
        const previous = this.last;
        if (previous?.target === target && previous.signature === signature() && previous.labels.length === allLabels.length &&
            previous.labels.every((label, index) => label === allLabels[index])) {
            this.activate = activate;
            return;
        }
        this.clear();
        this.activate = activate;
        for (const label of labels) {
            label.addEventListener('click', event => {
                const clicked = event.target as Element | null;
                if (event.defaultPrevented || (label.control && !labelOwners(host).includes(label.control as HTMLElement)) || clicked?.closest?.('a,button,input,textarea,select,[contenteditable]') || clicked && host.contains(clicked)) return;
                if (label.control) event.preventDefault();
                this.activate?.();
            }, { signal: this.scope.signal });
        }
        const namedBy = target.getAttribute('aria-labelledby');
        const explicitName = target.getAttribute('aria-label');
        if (shadow) {
            // Reflected element references can cross into an ancestor tree.
            // Older engines get a text fallback for external names/descriptions.
            const resolve = (value: string | null) => (value?.trim().split(/\s+/) ?? [])
                .map(id => (target.getRootNode() as ShadowRoot).getElementById?.(id) ?? root?.getElementById(id))
                .filter((el): el is HTMLElement => !!el);
            const refs = resolve(namedBy);
            const names = refs.length ? refs : explicitName ? [] : labels;
            const descriptions = resolve(target.getAttribute('aria-describedby'));
            this.shadowReference(target, 'ariaLabelledByElements', 'aria-labelledby', 'aria-label', names);
            this.shadowReference(target, 'ariaDescribedByElements', 'aria-describedby', 'aria-description', descriptions);
        } else if (!namedBy && !explicitName && labels.length) {
            const ids = allLabels.map(label => {
                if (!label.id) label.id = accessibleId(label, 'label');
                return label.id;
            });
            const value = joinIdRefs(...ids);
            if (value) this.write(target, 'aria-labelledby', value);
        }
        this.last = { target, labels: allLabels, signature: signature() };
    }

    private shadowReference(target: HTMLElement, property: 'ariaLabelledByElements' | 'ariaDescribedByElements', attribute: string, fallback: string, refs: HTMLElement[]): void {
        if (!refs.length) return;
        const reflected = target as HTMLElement & Partial<Record<typeof property, readonly Element[] | null>>;
        if (property in reflected) {
            const previous = target.getAttribute(attribute);
            reflected[property] = refs;
            this.scope.add(() => {
                // Do not undo a later consumer write.
                const current = reflected[property];
                if (target.getAttribute(attribute) !== '' || current?.length !== refs.length || refs.some((el, i) => current?.[i] !== el)) return;
                if (previous === null) target.removeAttribute(attribute);
                else target.setAttribute(attribute, previous);
            });
        } else {
            const text = refs.map(el => el.textContent?.trim() ?? '').filter(Boolean).join(' ');
            if (text) this.write(target, fallback, text);
        }
    }

    private write(target: HTMLElement, name: string, value: string): void {
        this.owned.push({ target, name, value, previous: target.getAttribute(name) });
        target.setAttribute(name, value);
    }
}

/** Built-in icon actions retain their existing DOM and geometry. */
export function iconAction(label: string, activate: () => void): Attributes {
    return {
        role: 'button', tabindex: 0, 'aria-label': label,
        onKeyDown: (event: KeyboardEvent) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!event.repeat) activate();
        },
    };
}

const actionNames = {
    clear: ['Clear value', 'پاک کردن مقدار'],
    show: ['Show password', 'نمایش رمز عبور'],
    hide: ['Hide password', 'پنهان کردن رمز عبور'],
    increment: ['Increase value', 'افزایش مقدار'],
    decrement: ['Decrease value', 'کاهش مقدار'],
    progress: ['Progress', 'پیشرفت'],
    measurement: ['Value', 'مقدار'],
    choice: ['Options', 'گزینه‌ها'],
    toggleOptions: ['Toggle options', 'نمایش یا بستن گزینه‌ها'],
    selectedItems: ['Selected items', 'موارد انتخاب‌شده'],
    remove: ['Remove', 'حذف'],
} as const;

export function accessibilityLabel(host: HTMLElement, name: keyof typeof actionNames): string {
    const lang = host.closest?.('[lang]')?.getAttribute('lang') ?? host.ownerDocument?.documentElement.lang ?? '';
    return actionNames[name][/^fa(?:-|$)/i.test(lang) ? 1 : 0];
}
