/** Explicit document color scheme; system defers to the browser media query. */
export type ThemeScheme = 'light' | 'dark' | 'system';
export type ResolvedThemeScheme = Exclude<ThemeScheme, 'system'>;

export const themeSchemeAttribute = 'data-eui-scheme';
export const darkSchemeQuery = '(prefers-color-scheme: dark)';

export function getThemeScheme(document: Document): ThemeScheme {
    const mode = document.documentElement?.getAttribute(themeSchemeAttribute);
    return mode === 'light' || mode === 'dark' ? mode : 'system';
}

export function resolveThemeScheme(document: Document): ResolvedThemeScheme {
    const mode = getThemeScheme(document);
    return mode === 'system'
        ? (document.defaultView?.matchMedia?.(darkSchemeQuery).matches ? 'dark' : 'light')
        : mode;
}

/** Attribute ownership follows the same restoration policy as inline tokens. */
export class ThemeSchemeStyle {
    private owned?: { before: string | null; applied: ThemeScheme };
    constructor(private readonly target: HTMLElement) {}

    set(mode: ThemeScheme): void {
        if (mode !== 'light' && mode !== 'dark' && mode !== 'system') throw new TypeError('Invalid EUI theme scheme');
        const current = this.target.getAttribute(themeSchemeAttribute);
        const before = this.owned && current === this.owned.applied ? this.owned.before : current;
        this.target.setAttribute(themeSchemeAttribute, mode);
        this.owned = { before, applied: mode };
    }

    reset(): void {
        const entry = this.owned;
        this.owned = undefined;
        if (!entry || this.target.getAttribute(themeSchemeAttribute) !== entry.applied) return;
        if (entry.before === null) this.target.removeAttribute(themeSchemeAttribute);
        else this.target.setAttribute(themeSchemeAttribute, entry.before);
    }
}
