import { deepEqual, deepGet, readField } from './deep';
import { formatSelectionLabel } from './values';

/** Snapshot option arrays; nullish entries represent no selectable value.
 * Distinct records with the same label remain distinct options. */
export function selectionOptions(value: unknown): unknown[] {
    if (!Array.isArray(value)) return [];
    const unique = new Set<unknown>();
    value.forEach(item => { if (item != null) unique.add(item); });
    return [...unique];
}

/** A malformed record must not prevent the rest of the menu from rendering. */
export function selectionLabel(item: unknown, field?: string, direct = false): string {
    try {
        return formatSelectionLabel(item, field ? (direct ? [readField(item, field)] : deepGet(item, field)) : []);
    } catch {
        try { return formatSelectionLabel(item); } catch { return 'Item'; }
    }
}

/** Match the displayed label (including primitives and fallback labels), or any
 * configured nested field value, including values omitted by label truncation. */
export function searchOptions(data: unknown, field: string | undefined, query: string): unknown[] {
    const search = query.toLowerCase();
    return selectionOptions(data).filter(item => {
        let values: unknown[] | undefined;
        let label: string;
        try {
            values = field ? deepGet(item, field) : [];
            label = formatSelectionLabel(item, values);
        } catch {
            try { label = formatSelectionLabel(item); } catch { label = 'Item'; }
        }
        if (label.toLowerCase().includes(search)) return true;
        if (!field) return false;
        try { return (values ?? deepGet(item, field)).some(value => String(value).toLowerCase().includes(search)); }
        catch { return false; }
    });
}

/** Operation-scoped membership: primitives use SameValueZero (the same
 * equality as deepEqual for primitives); objects retain structural semantics.
 * Never retain the index between renders or consumer updates. */
export function selectionMembership(selection: readonly unknown[]): (item: unknown) => boolean {
    const primitives = new Set<unknown>();
    const objects: object[] = [];
    for (const item of selection) {
        if (item !== null && typeof item === 'object') objects.push(item);
        else primitives.add(item);
    }
    return item => item !== null && typeof item === 'object'
        ? objects.some(value => deepEqual(value, item)) : primitives.has(item);
}
