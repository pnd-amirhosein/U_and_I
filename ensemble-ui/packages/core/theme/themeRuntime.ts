import { themeTokenNames, type ThemeTokenName } from './tokenNames.js';
import { ThemeStyle, notifyThemeChange } from './themeStyle.js';
import { ThemeSchemeStyle, getThemeScheme, resolveThemeScheme, type ThemeScheme, type ResolvedThemeScheme } from './themeScheme.js';

export { createTypographyTheme, type TypographyOptions } from './typographyTheme.js';

export { createBrandTheme, getColorContrast, type BrandOptions } from './branding.js';

export type { ThemeScheme, ResolvedThemeScheme } from './themeScheme.js';

export type { ThemeTokenName } from './tokenNames.js';
export type ThemeOverrides = Readonly<Partial<Record<ThemeTokenName, string>>>;
export interface ThemeController {
    /** Replace this controller's entire override set, restoring omitted properties. */
    apply(overrides: ThemeOverrides): void;
    /** Select a document-wide scheme; only document.documentElement may set it. */
    setScheme(mode: ThemeScheme): void;
    /** Restore the previous document scheme without changing token overrides. */
    resetScheme(): void;
    /** Read the current document mode (system if not explicitly selected). */
    getScheme(): ThemeScheme;
    /** Resolve the current effective document appearance. */
    getResolvedScheme(): ResolvedThemeScheme;
    /** Restore owned inline declarations; leave the controller and scheme available. */
    reset(): void;
    /** Refresh open overlays after an application-owned CSS change. */
    refresh(): void;
    /** Restore owned declarations and release the target. Idempotent. */
    dispose(): void;
}

const known = new Set<string>(themeTokenNames);
const targets = new WeakSet<HTMLElement>();

/** Explicit DOM target; importing this module does not access the DOM (SSR safe). */
export function createThemeController(target: HTMLElement): ThemeController {
    if (!target?.style || !target.ownerDocument) throw new TypeError('EUI theme requires an HTML element');
    if (targets.has(target)) throw new Error('EUI theme target already has a controller');
    const style = new ThemeStyle(target.style);
    const scheme = target === target.ownerDocument.documentElement ? new ThemeSchemeStyle(target) : undefined;
    targets.add(target);
    let disposed = false;
    const ensureActive = () => { if (disposed) throw new Error('EUI theme controller is disposed'); };
    const refresh = () => { ensureActive(); notifyThemeChange(target.ownerDocument); };
    const rootScheme = () => {
        ensureActive();
        if (!scheme) throw new Error('EUI color scheme requires document.documentElement');
        return scheme;
    };
    return {
        apply(overrides) {
            ensureActive();
            // Validate the complete input before changing any inline declaration.
            if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) throw new TypeError('Expected a theme override object');
            const next = new Map<string, string>();
            for (const [name, value] of Object.entries(overrides)) {
                if (!known.has(name)) throw new TypeError(`Unknown EUI theme token: ${name}`);
                if (value === undefined) continue;
                if (typeof value !== 'string' || !value.trim() || /!\s*important\s*$/i.test(value)) {
                    throw new TypeError(`Invalid EUI theme value: ${name}`);
                }
                next.set(name, value);
            }
            // A scoped custom property alone cannot change an inherited font-family.
            // Own the corresponding CSS declaration only while this override is active.
            if (target !== target.ownerDocument.documentElement && next.has('--font-all-fontFamily')) {
                next.set('font-family', 'var(--font-all-fontFamily)');
            }
            style.replace(next);
            refresh();
        },
        setScheme(mode) { rootScheme().set(mode); refresh(); },
        resetScheme() { rootScheme().reset(); refresh(); },
        getScheme() { ensureActive(); return getThemeScheme(target.ownerDocument); },
        getResolvedScheme() { ensureActive(); return resolveThemeScheme(target.ownerDocument); },
        reset() { ensureActive(); style.reset(); refresh(); },
        refresh,
        dispose() {
            if (disposed) return;
            style.reset();
            scheme?.reset();
            disposed = true;
            targets.delete(target);
            notifyThemeChange(target.ownerDocument);
        },
    };
}
