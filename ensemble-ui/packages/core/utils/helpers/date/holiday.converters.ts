// Map a Gregorian civil date to the zero-based Persian holiday table.
// Explicit calendar, numbering and local time avoid language/default-zone ambiguity.
const persianCalendar = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
    month: 'numeric', day: 'numeric',
});

export function persianHolidayIndex(date: Date): { month: number; day: number } | undefined {
    if (!Number.isFinite(+date) || persianCalendar.resolvedOptions().calendar !== 'persian') return undefined;
    const parts = persianCalendar.formatToParts(date);
    const month = Number(parts.find(part => part.type === 'month')?.value) - 1;
    const day = Number(parts.find(part => part.type === 'day')?.value) - 1;
    return Number.isInteger(month) && Number.isInteger(day) ? { month, day } : undefined;
}
