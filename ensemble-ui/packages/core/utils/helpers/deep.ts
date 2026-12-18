/** Read a dynamic field without exposing an unchecked `any` to callers. */
export function readField(value: unknown, key: string): unknown {
  return value == null ? undefined : (value as Record<string, unknown>)[key];
}

export function deepGet(obj: unknown, path: string): unknown[] {
  if (!obj || !path) return [];

  // Direct scalar paths avoid recursive traversal and path splitting.
  // Array-valued fields still use the original recursive lookup semantics.
  const direct = !path.includes('.');
  const first = direct ? readField(obj, path) : undefined;
  if (direct && !Array.isArray(first)) return first === undefined ? [] : [first];
  const parts = path.split('.');
  const results: unknown[] = [];

  function recurse(current: unknown, i: number) {
    if (current == null) return;

    const key = parts[i];
    const next = direct && i === 0 ? first : readField(current, key);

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

/** Structural comparison for arrays and plain records, with cycle protection.
 * Other objects retain identity semantics (except Dates, compared by time). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b || Object.is(a, b)) return true;
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
  const left = new WeakMap<object, object>();
  const right = new WeakMap<object, object>();
  const plain = (value: object) => {
    const prototype = Object.getPrototypeOf(value);
    return prototype === null || prototype === Object.prototype;
  };
  const equal = (x: unknown, y: unknown): boolean => {
    if (x === y || Object.is(x, y)) return true;
    if (x == null || y == null || typeof x !== 'object' || typeof y !== 'object') return false;
    if (x instanceof Date || y instanceof Date)
      return x instanceof Date && y instanceof Date && Object.is(x.getTime(), y.getTime());
    if (Array.isArray(x) !== Array.isArray(y)) return false;
    if (!Array.isArray(x) && (!plain(x) || !plain(y))) return false;
    if (left.has(x) || right.has(y)) return left.get(x) === y && right.get(y) === x;
    left.set(x, y); right.set(y, x);
    if (Array.isArray(x) && Array.isArray(y) && x.length !== y.length) return false;
    const keys = Object.keys(x);
    if (keys.length !== Object.keys(y).length) return false;
    return keys.every(key => Object.prototype.hasOwnProperty.call(y, key) && equal(readField(x, key), readField(y, key)));
  };
  try { return equal(a, b); } catch { return false; }
}


/** Filter by the existing nested display-field lookup, without modifying the source. */
export function filterByDisplayField<T>(items: readonly T[], field: string, query: string): T[] {
  const normalizedQuery = query.toLowerCase();
  return Array.isArray(items) ? items.filter(item =>
    deepGet(item, field).some(value => String(value).toLowerCase().includes(normalizedQuery)),
  ) : [];
}
