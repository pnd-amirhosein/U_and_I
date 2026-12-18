/**
 * Check the dispatched event's path against a component and any detached
 * overlay elements. The composed path also handles retargeted shadow events.
 * Call during event dispatch; paths are empty after dispatch finishes.
 */
export function isEventInside(
    event: Pick<Event, 'composedPath'>,
    ...boundaries: (EventTarget | null | undefined)[]
): boolean {
    const path = event.composedPath();
    return boundaries.some(boundary => boundary != null && path.includes(boundary));
}

/** Read a text control's value; ignore events without a string-valued target. */
export function readInputValue(event: Pick<Event, 'target'>): string | undefined {
    const target = event.target;
    return target && 'value' in target && typeof target.value === 'string'
        ? target.value
        : undefined;
}

/** Private composed controls consume their own domain notifications.
 * Native input/change events and all legacy events remain untouched.
 */
export const internalValueChangeListener = {
    onValueChange: (event: Event) => event.stopPropagation(),
};
