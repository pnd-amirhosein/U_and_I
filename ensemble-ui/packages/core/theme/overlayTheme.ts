import type { CleanupScope } from '../utils/helpers/lifecycle';
import { themeTokenNames } from './tokenNames';
import { ThemeStyle, themeChangeEvent } from './themeStyle';

/** Body-mounted overlays inherit the trigger's registered token context while open.
 * Keep explicit popup-local overrides and restore our own writes before DOM restoration.
 */
export function bindOverlayTheme(scope: CleanupScope, trigger: HTMLElement, popup: HTMLElement, update: () => void): void {
    const document = trigger.ownerDocument;
    const view = document?.defaultView;
    if (!view || popup.ownerDocument !== document || !popup.parentElement) return;
    const style = new ThemeStyle(popup.style);
    const signal = scope.signal;
    const sync = () => {
        if (signal.aborted || !trigger.isConnected || !popup.isConnected || !popup.parentElement) return;
        // Remove previous mirrored declarations before inspecting the destination cascade.
        style.reset();
        const source = view.getComputedStyle(trigger);
        const parent = view.getComputedStyle(popup.parentElement);
        const destination = view.getComputedStyle(popup);
        const next = new Map<string, string>();
        for (const name of themeTokenNames) {
            if (popup.style.getPropertyValue(name) !== '') continue;
            const value = source.getPropertyValue(name);
            const inherited = parent.getPropertyValue(name);
            // Only bridge inheritance differences, not popup-local CSS declarations.
            if (value !== inherited && destination.getPropertyValue(name) === inherited) {
                next.set(name, value === '' ? 'initial' : value);
            }
        }
        style.replace(next);
    };
    scope.add(() => style.reset(), signal);
    sync();
    document.addEventListener(themeChangeEvent, () => { sync(); if (!signal.aborted) update(); }, { signal });
}
