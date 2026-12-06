import { accessibleId, accessibilityLabel } from './accessibility';

export const selectionAttributes = ['role', 'aria-autocomplete', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-activedescendant'] as const;
export type SelectionAttributes = Record<string, string | undefined>;

export function withoutSelectionAttributes(attrs: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => !selectionAttributes.some(name => name === key.toLowerCase())));
}

/** The originating native input owns focus; detached options never enter the tab order. */
export class SelectionNavigation {
    private field?: HTMLElement;
    private popup?: HTMLElement;
    private options: HTMLElement[] = [];
    private active = -1;
    private pending: 'first' | 'last' | undefined;
    private published?: SelectionAttributes;

    constructor(private publish: (attributes: SelectionAttributes) => void) {}

    attributes(): SelectionAttributes {
        return {
            role: 'combobox', 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox',
            'aria-expanded': this.popup ? 'true' : 'false', 'aria-controls': this.popup?.id,
            'aria-activedescendant': this.options[this.active]?.id,
        };
    }

    private sync(): void {
        const attrs = this.attributes();
        if (this.field) for (const [name, value] of Object.entries(attrs)) {
            // Read actual DOM state, not just the last published snapshot:
            // Stencil or the consumer may have changed the field since then.
            const current = this.field.getAttribute(name);
            if (value === undefined) {
                if (current !== null) this.field.removeAttribute(name);
            } else if (current !== value) this.field.setAttribute(name, value);
        }
        if (!this.published || Object.entries(attrs).some(([name, value]) => this.published?.[name] !== value)) {
            this.published = attrs;
            this.publish(attrs);
        }
    }

    attach(host: HTMLElement, field: HTMLElement, popup: HTMLElement, options: HTMLElement[], multiple = false): void {
        this.options[this.active]?.classList.remove('keyboard-active');
        this.field = field;
        this.popup = popup;
        this.options = options;
        this.active = -1;
        popup.id = accessibleId(host, 'listbox');
        popup.setAttribute('role', 'listbox');
        popup.tabIndex = -1;
        popup.setAttribute('aria-label', accessibilityLabel(host, 'choice'));
        if (multiple) popup.setAttribute('aria-multiselectable', 'true');
        options.forEach((option, index) => {
            option.id = `${popup.id}-option-${index}`;
            option.setAttribute('role', 'option');
        });
        const pending = this.pending;
        this.pending = undefined;
        if (pending && options.length) this.move(pending === 'first' ? 0 : options.length - 1);
        else this.sync();
    }

    private move(index: number): void {
        this.options[this.active]?.classList.remove('keyboard-active');
        this.active = Math.max(0, Math.min(index, this.options.length - 1));
        const option = this.options[this.active];
        option?.classList.add('keyboard-active');
        this.sync();
        // Scroll only the listbox; scrollIntoView can move the whole document.
        if (option && this.popup) {
            const row = option.getBoundingClientRect(), list = this.popup.getBoundingClientRect();
            if (row.top < list.top + this.popup.clientTop) this.popup.scrollTop -= list.top + this.popup.clientTop - row.top;
            else if (row.bottom > list.top + this.popup.clientTop + this.popup.clientHeight)
                this.popup.scrollTop += row.bottom - list.top - this.popup.clientTop - this.popup.clientHeight;
        }
    }

    /** Clear references immediately, including when async results are superseded. */
    clear(keepPending = false): void {
        this.options[this.active]?.classList.remove('keyboard-active');
        this.options = [];
        this.active = -1;
        this.popup = undefined;
        if (!keepPending) this.pending = undefined;
        this.sync();
        this.field = undefined;
    }

    key(event: KeyboardEvent, open: () => void, close: () => void, pendingRequest = false): void {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Tab') { if (this.popup || pendingRequest) close(); return; }
        if (event.shiftKey) return;
        if (event.key === 'Escape' && (this.popup || pendingRequest)) {
            event.preventDefault(); event.stopPropagation(); close(); return;
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const forward = event.key === 'ArrowDown';
            if (!this.popup) {
                this.pending = forward ? 'first' : 'last';
                if (!pendingRequest) open();
            } else if (this.options.length) {
                this.move(this.active < 0 ? (forward ? 0 : this.options.length - 1) : this.active + (forward ? 1 : -1));
            }
            return;
        }
        if (event.key === 'Enter' && this.popup && this.active >= 0) {
            event.preventDefault();
            if (!event.repeat) this.options[this.active]?.click();
        }
    }
}

export function selectionStatus(host: HTMLElement, loading: boolean, count: number | null): string {
    const fa = /^fa(?:-|$)/i.test(host.closest?.('[lang]')?.getAttribute('lang') ?? host.ownerDocument?.documentElement.lang ?? '');
    if (loading) return fa ? 'در حال بارگذاری گزینه‌ها' : 'Loading options';
    if (count === null) return '';
    if (!count) return fa ? 'گزینه‌ای یافت نشد' : 'No options found';
    return fa ? `${count} گزینه موجود است` : `${count} ${count === 1 ? 'option' : 'options'} available`;
}
