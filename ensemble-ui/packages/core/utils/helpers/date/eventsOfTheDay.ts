import { CalendarEventType } from '../types';

/** Reject malformed intervals without altering consumer records. */
export function validCalendarEvent(event: unknown): event is CalendarEventType {
    if (!event || typeof event !== 'object') return false;
    const { startDate: from, dueDate: to, title } = event as CalendarEventType;
    return typeof title === 'string' && from instanceof Date && to instanceof Date &&
        Number.isFinite(+from) && Number.isFinite(+to) && to >= from;
}

/** Local calendar bounds are computed once per visible day, not per event. */
function dayBounds(date: Date): { start: number; end: number } | undefined {
    if (!(date instanceof Date) || !Number.isFinite(+date)) return undefined;
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    end.setHours(0, 0, 0, 0);
    return Number.isFinite(+start) && Number.isFinite(+end) ? { start: +start, end: +end } : undefined;
}

/** Local calendar day, with an exclusive next-midnight boundary. */
export function getEventsOfTheDay(events: CalendarEventType[], date: Date): CalendarEventType[] {
    const bounds = dayBounds(date);
    if (!bounds || !Array.isArray(events)) return [];
    const { start, end } = bounds;
    return events.filter(event => {
        if (!validCalendarEvent(event)) return false;
        const from = +event.startDate, to = +event.dueDate;
        return from < end && (to > start || (from === to && from >= start));
    });
}

/**
 * One render-scoped projection for the supplied days, in their original order.
 * Validate each event once, locate its first possible day by binary search and
 * append only to intersecting days. Preserve source order, duplicate records,
 * arbitrary day order and the original event references. No persistent cache.
 */
export function getEventsByDay(events: CalendarEventType[], dates: Date[]): CalendarEventType[][] {
    const result: CalendarEventType[][] = dates.map(() => []);
    if (!Array.isArray(events) || !events.length || !dates.length) return result;
    const days: { start: number; end: number; index: number }[] = [];
    dates.forEach((date, index) => {
        const bounds = dayBounds(date);
        if (bounds) days.push({ ...bounds, index });
    });
    days.sort((a, b) => a.start - b.start || a.end - b.end);
    if (!days.length) return result;
    // Normally local days are disjoint (or duplicates). Retain a linear fallback
    // if unusual civil-time transitions produce nonmonotonic end boundaries.
    const monotonic = days.every((day, i) => !i || day.end >= days[i - 1].end);
    for (const event of events) {
        if (!validCalendarEvent(event)) continue;
        const from = +event.startDate, to = +event.dueDate;
        let lo = 0, hi = days.length;
        if (monotonic) {
            while (lo < hi) {
                const mid = lo + Math.floor((hi - lo) / 2);
                if (days[mid].end <= from) lo = mid + 1;
                else hi = mid;
            }
        }
        for (let i = lo; i < days.length; i++) {
            const day = days[i];
            if (from === to ? day.start > from : day.start >= to) break;
            if (from < day.end && (to > day.start || (from === to && from >= day.start))) {
                result[day.index].push(event);
            }
        }
    }
    return result;
}

/** Prepare the fixed 24-hour wall-clock projection once for a displayed day. */
export function eventGeometryForDay(date: Date, pxPerHour: number) {
    const bounds = dayBounds(date);
    const validScale = Number.isFinite(pxPerHour) && pxPerHour > 0 && Number.isFinite(pxPerHour * 24);
    return (start: Date, end: Date) => {
        if (!bounds || !validScale || !(start instanceof Date) || !(end instanceof Date) ||
            !Number.isFinite(+start) || !Number.isFinite(+end) || end < start) return { top: 0, height: 0 };
        const { start: dayStart, end: dayEnd } = bounds;
        if (+start >= dayEnd || +end < dayStart || (+end === dayStart && +start < dayStart)) return { top: 0, height: 0 };
        const hour = (value: Date) => +value <= dayStart ? 0 : +value >= dayEnd ? 24 :
            value.getHours() + value.getMinutes() / 60 + value.getSeconds() / 3600 + value.getMilliseconds() / 3600000;
        const startHour = hour(start);
        const top = startHour * pxPerHour;
        // Repeated local times during a fall-back transition share a grid slot.
        const height = Math.min(Math.max(1, (hour(end) - startHour) * pxPerHour), Math.max(0, 24 * pxPerHour - top));
        return { top, height };
    };
}

/** Map clipped instants to the fixed 24-hour wall-clock grid (also on DST days). */
export function eventDayGeometry(start: Date, end: Date, date: Date, pxPerHour: number) {
    return eventGeometryForDay(date, pxPerHour)(start, end);
}
