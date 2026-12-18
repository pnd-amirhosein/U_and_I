// calendar.utils.ts

/** Clone only finite Date values; the public date domain is local civil time. */
export function validDate(value: unknown): Date | undefined {
    return value instanceof Date && Number.isFinite(value.getTime()) ? new Date(value.getTime()) : undefined;
}

/** Unlike the multi-argument Date constructor, years 0–99 remain literal. */
export function civilDate(year: number, month: number, day = 1): Date {
    const date = new Date(0);
    date.setHours(0, 0, 0, 0);
    date.setFullYear(year, month, day);
    date.setHours(0, 0, 0, 0);
    return date;
}

export function validCalendarMonth(year: number, month: number): boolean {
    return Number.isInteger(year) && Number.isInteger(month) && month >= 0 && month < 12 &&
        Number.isFinite(+civilDate(year, month, 1)) && Number.isFinite(+civilDate(year, month + 1, 0));
}

export function getCalendarDays(year: number, month: number): Date[] {
    const days: Date[] = [];

    if (!validCalendarMonth(year, month)) return days;
    const firstOfMonth = civilDate(year, month, 1);
    const startDay = firstOfMonth.getDay();

    const startDate = new Date(firstOfMonth);
    startDate.setDate(firstOfMonth.getDate() - startDay);


    for (let i = 0; i < 42; i++) {
        const d = civilDate(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
        if (!Number.isFinite(+d)) return [];
        days.push(d);
    }

    return days;
}

export function removeExtraWeek(days: Date[], month: number): Date[] {
    const lastWeek = days.slice(-7);

    const allOutside =
        lastWeek.every(d => d.getMonth() !== month);

    return allOutside ? days.slice(0, -7) : days;
}

export function monthNumberToText(month: number, format: "long" | "short" | "narrow" = "long", locale = "en-US") {
    return new Date(2000, month).toLocaleString(locale, { month: format });
}

export const MONTHS = Array.from({ length: 12 }, (_, i) =>
    new Date(2000, i).toLocaleString("en-US", { month: "long" })
);

export function monthTextToNumber(monthName: string): number {
    return MONTHS.findIndex(
        m => m.toLowerCase() === monthName.toLowerCase()
    );
}

export function formatHour12(date: Date): string {
    const hours24 = date.getHours(); // 0–23

    const period = hours24 >= 12 ? 'pm' : 'am';
    const hours12 = hours24 % 12 || 12; // converts 0 → 12

    const paddedHour = hours12.toString().padStart(2, '0');

    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${paddedHour}:${minutes}${period}`;
}

export function weeksInMonth(date: Date) {

    const year = date.getFullYear();
    const month = date.getMonth();

    const firstDay =
        civilDate(year, month, 1).getDay();

    const daysInMonth =
        civilDate(year, month + 1, 0).getDate();

    return Math.ceil(
        (firstDay + daysInMonth) / 7
    );
}

export function daysInMonth(date: Date) {

    return civilDate(
        date.getFullYear(),
        date.getMonth() + 1,
        0
    ).getDate();
}

export function getWeekOfMonth(date: Date) {

    const firstDayOfMonth = civilDate(
        date.getFullYear(),
        date.getMonth(),
        1
    );

    return Math.ceil(
        (date.getDate() + firstDayOfMonth.getDay()) / 7
    );
}

export function getCurrentWeekIndex(date: Date, correctGridInput?: Date[]): number {

    if (!correctGridInput) return getWeekOfMonth(date) - 1;

    // Compare local calendar days, not instants: midnight and later times on
    // a Sunday belong to the same (new) row, including the final grid row.
    const index = correctGridInput.findIndex(day =>
        day.getFullYear() === date.getFullYear() &&
        day.getMonth() === date.getMonth() && day.getDate() === date.getDate());
    return index < 0 ? -1 : Math.floor(index / 7);
}

export function getRelativeDate(start: Date | string, end?: Date | string | null): string {

    const startDate = new Date(start);

    const endDate =
        end != null &&
            new Date(end).getTime() >= startDate.getTime() ? new Date(end) : new Date();

    const diffMs = endDate.getTime() - startDate.getTime();

    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m`;

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d`;

    const diffWeeks = Math.floor(diffDays / 7);
    if (diffWeeks < 4) return `${diffWeeks}w`;

    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths < 12) return `${diffMonths}mo`;

    const diffYears = Math.floor(diffMonths / 12);
    return `${diffYears}y`;
}

export function formatMonthYear(date: Date | string, locale = "en-US"): string {
    return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric" }).format(new Date(date));
}