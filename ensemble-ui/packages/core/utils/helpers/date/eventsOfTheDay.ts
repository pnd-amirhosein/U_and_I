import { CalendarEventType } from '../types';

/** Reject malformed intervals without altering consumer records. */
export function validCalendarEvent(event: unknown): event is CalendarEventType {
    if (!event || typeof event !== 'object') return false;
    const { startDate: from, dueDate: to, title } = event as CalendarEventType;
    return typeof title === 'string' && from instanceof Date && to instanceof Date &&
        Number.isFinite(+from) && Number.isFinite(+to) && to >= from;
}

/** Local calendar day, with an exclusive next-midnight boundary. */
export function getEventsOfTheDay(events: CalendarEventType[], date: Date): CalendarEventType[] {
    if (!(date instanceof Date) || !Number.isFinite(+date)) return [];
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    end.setHours(0, 0, 0, 0);
    if (!Array.isArray(events) || !Number.isFinite(+start) || !Number.isFinite(+end)) return [];
    return events.filter(event => {
        if (!validCalendarEvent(event)) return false;
        const from = event.startDate, to = event.dueDate;
        // A zero-duration event is a point, not a positive interval.
        return from < end && (to > start || (+from === +to && from >= start));
    });
}

/** Map clipped instants to the fixed 24-hour wall-clock grid (also on DST days). */
export function eventDayGeometry(start: Date, end: Date, date: Date, pxPerHour: number) {
    if (![start, end, date].every(value => value instanceof Date && Number.isFinite(+value)) ||
        end < start || !Number.isFinite(pxPerHour) || pxPerHour <= 0 || !Number.isFinite(pxPerHour * 24)) return { top: 0, height: 0 };
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    dayEnd.setHours(0, 0, 0, 0);
    if (!Number.isFinite(+dayEnd) || start >= dayEnd || end < dayStart || (end.getTime() === dayStart.getTime() && start < dayStart)) return { top: 0, height: 0 };
    const hour = (value: Date) => value <= dayStart ? 0 : value >= dayEnd ? 24 :
        value.getHours() + value.getMinutes() / 60 + value.getSeconds() / 3600 + value.getMilliseconds() / 3600000;
    const top = hour(start) * pxPerHour;
    // Repeated local times during a fall-back transition share a grid slot.
    const height = Math.min(Math.max(1, (hour(end) - hour(start)) * pxPerHour), Math.max(0, 24 * pxPerHour - top));
    return { top, height };
}
