/** Native boolean attributes use presence semantics; false/null/undefined omit them. */
export function nativeFlag(attrs: Record<string, unknown> | undefined, name: string): boolean {
    if (!attrs) return false;
    return Object.entries(attrs).some(([key, value]) => key.toLowerCase() === name.toLowerCase() &&
        value !== false && value !== null && value !== undefined);
}

/** State flags are applied explicitly after forwarding the remaining native attributes. */
export function withoutInteractionFlags(attrs: Record<string, unknown> | undefined): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs ?? {}).filter(([key]) =>
        !['disabled', 'readonly', 'loading'].includes(key.toLowerCase())));
}
