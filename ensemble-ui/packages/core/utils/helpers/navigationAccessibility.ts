import { isRtl } from './keyboard';

export function navigationName(host: HTMLElement, en: string, fa: string): string {
    const lang = host.closest?.('[lang]')?.getAttribute('lang') ?? host.ownerDocument?.documentElement?.lang ?? '';
    return /^fa(?:-|$)/i.test(lang) ? fa : en;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

export function navigationDate(host: HTMLElement, date: Date): string {
    if (!Number.isFinite(+date)) return navigationName(host, 'Unknown date', 'تاریخ نامشخص');
    // Calendar arithmetic is Gregorian even when its accessible names are Persian.
    const lang = navigationName(host, 'en', 'fa');
    let formatter = dateFormatters.get(lang);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat(lang, { calendar: 'gregory', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        dateFormatters.set(lang, formatter);
    }
    return formatter.format(date);
}

export function plainKey(event: KeyboardEvent): boolean {
    return !event.defaultPrevented && !event.isComposing && event.keyCode !== 229 &&
        !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

/** Retain the existing clickable markup, but expose a single named action. */
export function navigationAction(activate: () => void, label?: string, disabled = false, focusable = !disabled) {
    return {
        role: 'button', tabindex: focusable ? 0 : -1,
        'aria-label': label, 'aria-disabled': disabled ? 'true' : undefined,
        onKeyDown: (event: KeyboardEvent) => {
            if (!plainKey(event) || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault(); event.stopPropagation();
            if (!disabled && !event.repeat) activate();
        },
    };
}

/** Roving focus for owned, non-nested choice cells; selection remains external. */
export class NavigationCells {
    private active?: number;
    private context?: string;
    start(context: string, preferred: number, count: number): void {
        if (context !== this.context || this.active === undefined || this.active >= count) {
            this.active = Math.max(0, Math.min(Number.isFinite(preferred) ? Math.trunc(preferred) : 0, count - 1));
            this.context = context;
        }
    }
    attributes(index: number, columns: number, activate: () => void, label?: string, enabled = true, role = 'button') {
        if (!enabled) return { role: 'group', 'aria-label': label };
        return {
            ...navigationAction(activate, label), role,
            'data-eui-nav-cell': String(index), tabindex: index === this.active ? 0 : -1,
            onFocus: (event: FocusEvent) => this.focus(event.currentTarget as HTMLElement, index, false),
            onKeyDown: (event: KeyboardEvent) => {
                if (!plainKey(event)) return;
                const target = event.currentTarget as HTMLElement;
                if (event.target !== target) return;
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault(); event.stopPropagation();
                    if (!event.repeat) activate();
                    return;
                }
                const cells = this.cells(target);
                const delta = event.key === 'ArrowLeft' ? (isRtl(target) ? 1 : -1) :
                    event.key === 'ArrowRight' ? (isRtl(target) ? -1 : 1) :
                    event.key === 'ArrowUp' ? -columns : event.key === 'ArrowDown' ? columns : 0;
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? cells.length - 1 : delta ? index + delta : -1;
                if (!delta && event.key !== 'Home' && event.key !== 'End') return;
                event.preventDefault(); event.stopPropagation();
                const cell = cells[next];
                if (cell) this.focus(cell, next, true);
            },
        };
    }
    private cells(target: HTMLElement): HTMLElement[] {
        return Array.from(target.parentElement?.children ?? []).filter((el): el is HTMLElement => el.hasAttribute('data-eui-nav-cell'));
    }
    private focus(target: HTMLElement, index: number, move: boolean): void {
        this.active = index;
        for (const cell of this.cells(target)) cell.tabIndex = cell === target ? 0 : -1;
        if (move) target.focus();
    }
}

/** Recover focus only when an owned navigation item disappears during a render.
 * Do not move focus from another control, or change manual activation policy. */
export class NavigationFocusRecovery {
    private previous?: HTMLElement;

    capture(host: HTMLElement, itemSelector: string): void {
        const active = host.ownerDocument?.activeElement as HTMLElement | null | undefined;
        this.previous = active?.matches(itemSelector) && active.closest(host.localName) === host ? active : undefined;
    }

    restore(host: HTMLElement, targetSelector: string): void {
        const previous = this.previous;
        this.previous = undefined;
        if (!previous || previous.isConnected || !host.isConnected) return;
        const doc = host.ownerDocument;
        if (doc.activeElement && doc.activeElement !== doc.body) return;
        const target = Array.from(host.querySelectorAll<HTMLElement>(targetSelector))
            .find(item => item.closest(host.localName) === host);
        target?.focus();
    }
}
