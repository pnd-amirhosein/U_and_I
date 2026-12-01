interface InlineValue { value: string; priority: string }
interface OwnedValue { before: InlineValue; applied: InlineValue }

const read = (style: CSSStyleDeclaration, name: string): InlineValue => ({
    value: style.getPropertyValue(name), priority: style.getPropertyPriority(name),
});
const equal = (a: InlineValue, b: InlineValue) => a.value === b.value && a.priority === b.priority;

/** Own only the inline declarations we write. Never restore over a newer external edit. */
export class ThemeStyle {
    private owned = new Map<string, OwnedValue>();
    constructor(private readonly style: CSSStyleDeclaration) {}

    replace(next: ReadonlyMap<string, string>): void {
        for (const [name, entry] of this.owned) {
            if (next.has(name)) continue;
            if (equal(read(this.style, name), entry.applied)) {
                if (entry.before.value === '') this.style.removeProperty(name);
                else this.style.setProperty(name, entry.before.value, entry.before.priority);
            }
            this.owned.delete(name);
        }
        for (const [name, value] of next) {
            const current = read(this.style, name);
            const old = this.owned.get(name);
            const before = old && equal(current, old.applied) ? old.before : current;
            this.style.setProperty(name, value);
            this.owned.set(name, { before, applied: read(this.style, name) });
        }
    }

    reset(): void { this.replace(new Map()); }
}

// A document-level signal works across separately bundled library entry points.
export const themeChangeEvent = 'eui:theme-change';

export function notifyThemeChange(document: Document): void {
    const EventConstructor = document.defaultView?.Event;
    if (EventConstructor) document.dispatchEvent(new EventConstructor(themeChangeEvent));
}
