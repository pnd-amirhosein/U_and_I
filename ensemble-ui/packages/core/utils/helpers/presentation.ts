/** Resolve runtime values against existing visual variants without mutating props. */
export function visualVariant<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
    return typeof value === 'string' && allowed.includes(value as T) ? value as T : fallback;
}

/** Accept record-shaped data without treating strings, arrays or dates as records. */
export function isDisplayRecord(value: unknown): value is Record<string, unknown> {
    if (!value || typeof value !== 'object') return false;
    return Object.prototype.toString.call(value) === '[object Object]';
}

export function displayText(value: unknown): string {
    if (typeof value === 'string' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

/** A URL is data inside a CSS string, not an unquoted CSS expression. */
export function backgroundImage(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) return 'none';
    return `url("${value.replace(/[\\"\n\r\f]/g, char => {
        if (char === '\n') return '\\a ';
        if (char === '\r') return '\\d ';
        if (char === '\f') return '\\c ';
        return '\\' + char;
    })}")`;
}

/** Never substitute a fabricated date for missing or malformed data. */
export function displayDate(value: unknown): Date | undefined {
    if (!(value instanceof Date) && (typeof value !== 'string' || !value.trim())) return undefined;
    const date = new Date(value as Date | string);
    return Number.isFinite(date.getTime()) ? date : undefined;
}
