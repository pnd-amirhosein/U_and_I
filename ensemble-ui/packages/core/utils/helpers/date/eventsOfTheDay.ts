import { CalendarEventType } from '../types';

/** Local calendar day, with an exclusive next-midnight boundary. */
export function getEventsOfTheDay(events: CalendarEventType[], date: Date): CalendarEventType[] {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return events.filter(event => {
        const from = event?.startDate, to = event?.dueDate;
        if (!(from instanceof Date) || !(to instanceof Date) || !Number.isFinite(+from) || !Number.isFinite(+to) || to < from) return false;
        // A zero-duration event is a point, not a positive interval.
        return from < end && (to > start || (+from === +to && from >= start));
    });
}

/** Map clipped instants to the fixed 24-hour wall-clock grid (also on DST days). */
export function eventDayGeometry(start: Date, end: Date, date: Date, pxPerHour: number) {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const hour = (value: Date) => value <= dayStart ? 0 : value >= dayEnd ? 24 :
        value.getHours() + value.getMinutes() / 60 + value.getSeconds() / 3600 + value.getMilliseconds() / 3600000;
    const top = hour(start) * pxPerHour;
    // Repeated local times during a fall-back transition share a grid slot.
    const height = Math.min(Math.max(1, (hour(end) - hour(start)) * pxPerHour), Math.max(0, 24 * pxPerHour - top));
    return { top, height };
}
