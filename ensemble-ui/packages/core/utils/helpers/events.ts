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
