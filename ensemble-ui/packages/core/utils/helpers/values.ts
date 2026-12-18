/** Normalize a nullable text value without losing zero or false. */
export function toText(value: unknown): string {
    return value == null ? '' : String(value);
}

/** Clamp a number to an ordered, finite range; invalid values use its lower bound. */
export function clampNumber(value: number, min: number, max: number): number {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

/** Map an ordered, finite range to 0–1. Invalid or degenerate ranges render empty. */
export function normalizeRatio(value: number, min: number, max: number): number {
    const span = max - min;
    if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(span) || span <= 0) return 0;
    return (clampNumber(value, min, max) - min) / span;
}

/** Read a complete decimal number, not a numeric prefix or a non-decimal literal. */
function readDecimal(value: string): number {
    const text = value.trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return 0;
    const number = Number(text);
    return Number.isFinite(number) ? number : 0;
}

function decimalPlaces(value: number): number {
    const [mantissa, exponent = '0'] = value.toString().split('e');
    return Math.max(0, (mantissa.split('.')[1]?.length ?? 0) - Number(exponent));
}

/** Step a text-backed number. Invalid configuration or overflow leaves the value unchanged. */
export function stepNumericValue(
    value: string | null | undefined,
    step: number,
    direction: 1 | -1,
    min?: number,
    max?: number,
): string | undefined {
    if (!Number.isFinite(step) || step < 0 ||
        (min !== undefined && !Number.isFinite(min)) ||
        (max !== undefined && !Number.isFinite(max)) ||
        (min !== undefined && max !== undefined && min > max)) return undefined;

    const current = readDecimal(toText(value));
    const sum = current + direction * step;
    if (!Number.isFinite(sum)) return undefined;

    // Round to the precision of the operands, not an arbitrary fixed precision.
    const precision = Math.max(decimalPlaces(current), decimalPlaces(step));
    let next = precision <= 100 ? Number(sum.toFixed(precision)) : sum;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    return String(next);
}

/** Format resolved selection fields, preserving valid empty, zero and false labels. */
export function formatSelectionLabel(item: unknown, values: readonly unknown[] = []): string {
    if (item === null || typeof item !== 'object') return String(item);

    if (values.length === 1 && values[0] != null) return String(values[0]);
    const resolved = values.filter(value => value != null).slice(0, 3);
    if (resolved.length) return resolved.map(String).join(' | ');

    const { title, name, id } = item as Record<string, unknown>;
    return String(title ?? name ?? `Item (ID: ${id})`);
}
