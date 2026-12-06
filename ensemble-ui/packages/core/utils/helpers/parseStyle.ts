// Bounded cache of parsed declarations; never expose the stored object to callers.
const styleCache = new Map<string, Record<string, string>>();
const MAX_STYLE_ENTRIES = 64;
const MAX_STYLE_LENGTH = 2048;

/** Convert a CSS property name to a Stencil style-object key. */
function toStyleKey(name: string): string {
    // CSS custom properties are case-sensitive and must use setProperty().
    if (name.startsWith('--')) return name;

    return name
        .replace(/^-ms-/, 'ms-')
        .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

/**
 * Convert inline CSS declarations to a Stencil style object.
 * Keep delimiters inside strings, escaped characters and CSS functions/blocks.
 * This is a declaration splitter, not a CSS validator; the browser validates values.
 * Stencil style objects do not support the CSS !important priority separately.
 */
export function parseStyleString(styleStr?: string): Record<string, string> | undefined {
    if (typeof styleStr !== 'string' || !styleStr) return undefined;

    const cacheable = styleStr.length <= MAX_STYLE_LENGTH;
    const cached = cacheable ? styleCache.get(styleStr) : undefined;
    if (cached) return { ...cached };

    const declarations = new Map<string, string>();
    const closingBrackets: string[] = [];
    let declaration = '';
    let separator = -1;
    let quote = '';
    let malformed = false;

    const commit = () => {
        if (!malformed && separator !== -1) {
            const key = declaration.slice(0, separator).trim();
            const value = declaration.slice(separator + 1).trim();

            if (/^(?:--[^\s:;]+|-?[a-zA-Z][a-zA-Z0-9-]*)$/.test(key) && value) {
                declarations.set(toStyleKey(key), value);
            }
        }

        declaration = '';
        separator = -1;
        malformed = false;
    };

    for (let i = 0; i < styleStr.length; i++) {
        const char = styleStr[i];

        if (char === '\\') {
            declaration += char + (styleStr[++i] ?? '');
            continue;
        }

        if (quote) {
            declaration += char;
            if (char === quote) quote = '';
            continue;
        }

        if (char === '"' || char === "'") {
            quote = char;
        } else if (char === '/' && styleStr[i + 1] === '*') {
            const end = styleStr.indexOf('*/', i + 2);
            if (end === -1) {
                malformed = true;
                break;
            }
            declaration += ' ';
            i = end + 1;
            continue;
        } else if (char === '(' || char === '[' || char === '{') {
            closingBrackets.push(char === '(' ? ')' : char === '[' ? ']' : '}');
        } else if (char === ')' || char === ']' || char === '}') {
            if (closingBrackets[closingBrackets.length - 1] === char) {
                closingBrackets.pop();
            } else {
                malformed = true;
            }
        } else if (closingBrackets.length === 0) {
            if (char === ';') {
                commit();
                continue;
            }
            if (char === ':' && separator === -1) separator = declaration.length;
        }

        declaration += char;
    }

    if (!quote && closingBrackets.length === 0) commit();

    const result = Object.fromEntries(declarations);
    if (cacheable) {
        if (styleCache.size >= MAX_STYLE_ENTRIES) styleCache.delete(styleCache.keys().next().value!);
        styleCache.set(styleStr, result);
        return { ...result };
    }
    return result;
}
