const sharedExclusions = ['class', 'styleValue', 'nativeAttrs'] as const;

/**
 * Copy host attributes to an internal element, excluding component-owned attributes.
 * HTML attribute names are case-insensitive; Stencil also uses kebab-case aliases.
 * Keep native values as strings (including empty boolean attributes).
 * Explicit nativeAttrs are applied separately by the component.
 */
export function getNativeAttributes(
    attributes: ArrayLike<Pick<Attr, 'name' | 'value'>>,
    exclusions: readonly string[] = [],
): Record<string, string> {
    const excluded = new Set<string>();

    for (const name of [...sharedExclusions, ...exclusions]) {
        excluded.add(name.toLowerCase());
        excluded.add(name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase());
    }

    return Object.fromEntries(
        Array.from(attributes)
            .filter(attr => !excluded.has(attr.name.toLowerCase()))
            .map(attr => [attr.name, attr.value]),
    );
}
