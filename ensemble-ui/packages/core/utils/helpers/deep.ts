/** Read a dynamic field without exposing an unchecked `any` to callers. */
export function readField(value: unknown, key: string): unknown {
  return value == null ? undefined : (value as Record<string, unknown>)[key];
}

export function deepGet(obj: unknown, path: string): unknown[] {
  if (!obj || !path) return [];

  const parts = path.split('.');
  const results: unknown[] = [];

  function recurse(current: unknown, i: number) {
    if (current == null) return;

    const key = parts[i];
    const next = readField(current, key);

    if (Array.isArray(next)) {
      next.forEach(item => recurse(item, i + 1));
    } else if (i < parts.length - 1) {
      recurse(next, i + 1);
    } else if (next !== undefined) {
      results.push(next);
    }
  }

  recurse(obj, 0);
  return results;
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((el, idx) => deepEqual(el, b[idx]));
  }

  if (typeof a === "object" && typeof b === "object") {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;

    return aKeys.every(key => Object.prototype.hasOwnProperty.call(b, key) && deepEqual(readField(a, key), readField(b, key)));
  }

  return false;
}


/** Filter by the existing nested display-field lookup, without modifying the source. */
export function filterByDisplayField<T>(items: readonly T[], field: string, query: string): T[] {
  const normalizedQuery = query.toLowerCase();
  return Array.isArray(items) ? items.filter(item =>
    deepGet(item, field).some(value => String(value).toLowerCase().includes(normalizedQuery)),
  ) : [];
}
