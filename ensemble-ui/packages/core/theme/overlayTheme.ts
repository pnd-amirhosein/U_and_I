import type { CleanupScope } from '../utils/helpers/lifecycle';
import { themeTokenNames } from './tokenNames';
import { ThemeStyle, themeChangeEvent } from './themeStyle';
import { darkSchemeQuery } from './themeScheme';

/** Body-mounted overlays inherit the trigger's registered tokens, font and direction while open.
 * Keep explicit popup-local overrides and restore our own writes before DOM restoration.
 */
export function bindOverlayTheme(scope: CleanupScope, trigger: HTMLElement, popup: HTMLElement, update: () => void): void {
    const document = trigger.ownerDocument;
    const view = document?.defaultView;
    if (!view || popup.ownerDocument !== document || !popup.parentElement) return;
    const style = new ThemeStyle(popup.style);
    const signal = scope.signal;
    let ownedDir: string | undefined;
    const resetDirection = () => {
        if (ownedDir !== undefined && popup.getAttribute('dir') === ownedDir) popup.removeAttribute('dir');
        ownedDir = undefined;
    };
    const sync = () => {
        if (signal.aborted || !trigger.isConnected || !popup.isConnected || !popup.parentElement) return;
        // Remove previous mirrored declarations before inspecting the destination cascade.
        style.reset();
        resetDirection();
        const source = view.getComputedStyle(trigger);
        const parent = view.getComputedStyle(popup.parentElement);
        const destination = view.getComputedStyle(popup);
        const next = new Map<string, string>();
        // Bridge the computed font and direction in addition to registered custom properties.
        for (const name of [...themeTokenNames, 'font-family', 'direction']) {
            if (name === 'direction' && popup.getAttribute('dir') !== null) continue;
            if (popup.style.getPropertyValue(name) !== '') continue;
            const value = source.getPropertyValue(name);
            const inherited = parent.getPropertyValue(name);
            // Only bridge inheritance differences, not popup-local CSS declarations.
            if (value !== inherited && destination.getPropertyValue(name) === inherited) {
                next.set(name, value === '' ? 'initial' : value);
            }
        }
        style.replace(next);
        // Native dir also carries semantic direction across the detached boundary,
        // including :dir() selectors. Respect explicit popup-local direction.
        if (popup.getAttribute('dir') === null) {
            const direction = view.getComputedStyle(popup).getPropertyValue('direction');
            if (direction === 'ltr' || direction === 'rtl') {
                popup.setAttribute('dir', direction);
                ownedDir = direction;
            }
        }
    };
    scope.add(() => { style.reset(); resetDirection(); }, signal);
    sync();
    const refresh = () => { sync(); if (!signal.aborted) update(); };
    document.addEventListener(themeChangeEvent, refresh, { signal });
    // Observe only direction attributes on the two ancestor chains, not our own
    // popup writes or the entire document. CSS-only changes use theme.refresh().
    if (view.MutationObserver) {
        const observer = new view.MutationObserver(refresh);
        const ancestors = new Set<HTMLElement>();
        for (const start of [trigger, popup.parentElement]) {
            for (let node: HTMLElement | null = start; node; node = node.parentElement) ancestors.add(node);
        }
        for (const node of ancestors) observer.observe(node, { attributes: true, attributeFilter: ['dir'] });
        scope.add(() => observer.disconnect(), signal);
    }
    // CSS follows OS changes natively, but a detached popup can contain mirrored
    // values from media-dependent scoped CSS, even when EUI uses an explicit mode.
    const media = view.matchMedia?.(darkSchemeQuery);
    if (media) {
        const changed = refresh;
        if (typeof media.addEventListener === 'function') {
            media.addEventListener('change', changed);
            scope.add(() => media.removeEventListener('change', changed), signal);
        } else if (typeof media.addListener === 'function') {
            media.addListener(changed);
            scope.add(() => media.removeListener(changed), signal);
        }
    }
}
