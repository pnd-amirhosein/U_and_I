/** Join class fragments, preserving the first occurrence of each HTML class token. */
export function classNames(...values: (string | false | null | undefined)[]): string {
    const tokens = new Set<string>();

    for (const value of values) {
        if (!value) continue;

        for (const token of value.split(/[\t\n\f\r ]+/)) {
            if (token) tokens.add(token);
        }
    }

    return [...tokens].join(' ');
}
