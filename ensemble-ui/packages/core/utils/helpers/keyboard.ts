/** Return the next enabled item for a horizontal/vertical choice group. */
export function choiceKeyIndex(key: string, current: number, enabled: readonly number[], rtl: boolean): number | undefined {
    if (!enabled.length) return undefined;
    if (key === 'Home') return enabled[0];
    if (key === 'End') return enabled[enabled.length - 1];
    const delta = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 :
        key === 'ArrowRight' ? (rtl ? -1 : 1) : key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0;
    if (!delta) return undefined;
    const index = enabled.indexOf(current);
    return index < 0 ? enabled[delta > 0 ? 0 : enabled.length - 1] : enabled[(index + delta + enabled.length) % enabled.length];
}

export function isRtl(element: HTMLElement): boolean {
    return element.ownerDocument?.defaultView?.getComputedStyle(element).direction === 'rtl';
}
