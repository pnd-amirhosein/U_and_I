import { deepGet, readField } from './deep';
import { formatSelectionLabel } from './values';

/** Snapshot option arrays; nullish entries represent no selectable value.
 * Distinct records with the same label remain distinct options. */
export function selectionOptions(value: unknown): unknown[] {
    return Array.isArray(value) ? [...new Set(value.filter(item => item != null))] : [];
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
        if (selectionLabel(item, field).toLowerCase().includes(search)) return true;
        if (!field) return false;
        try { return deepGet(item, field).some(value => String(value).toLowerCase().includes(search)); }
        catch { return false; }
    });
}
