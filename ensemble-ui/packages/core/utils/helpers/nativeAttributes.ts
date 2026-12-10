const sharedExclusions = ['class', 'style', 'styleValue', 'nativeAttrs', 'ref', 'key'] as const;
const exclusionCache = new Map<string, Set<string>>();

// Call sites often supply a fresh array of the same component-owned names on
// every render. Cache only the exclusion vocabulary, never live DOM values.
function excludedNames(exclusions: readonly string[]): Set<string> {
    const key = JSON.stringify(exclusions);
    const cacheable = key.length <= 1024;
    const cached = cacheable ? exclusionCache.get(key) : undefined;
    if (cached) return cached;
    const excluded = new Set<string>();
    for (const name of [...sharedExclusions, ...exclusions]) {
        excluded.add(name.toLowerCase());
        excluded.add(name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase());
    }
    if (cacheable) {
        if (exclusionCache.size >= 64) exclusionCache.delete(exclusionCache.keys().next().value!);
        exclusionCache.set(key, excluded);
    }
    return excluded;
}

/**
 * Copy host attributes to an internal element, excluding component-owned attributes.
 * HTML attribute names are case-insensitive; Stencil also uses kebab-case aliases.
 * Keep forwarded native values as strings (including empty boolean attributes).
 * Host CSS stays on the host: a raw style attribute is not a Stencil style object.
 * Internal styling is supplied separately through styleValue/nativeAttrs.
 * Framework ref/key metadata must not become Stencil JSX callbacks or keys.
 * Explicit nativeAttrs are applied separately by the component.
 */
export function getNativeAttributes(
    attributes: ArrayLike<Pick<Attr, 'name' | 'value'>>,
    exclusions: readonly string[] = [],
): Record<string, string> {
    const excluded = excludedNames(exclusions);
    const entries: [string, string][] = [];
    for (let i = 0; i < attributes.length; i++) {
        const attr = attributes[i];
        if (!excluded.has(attr.name.toLowerCase())) entries.push([attr.name, attr.value]);
    }
    return Object.fromEntries(entries);
}
