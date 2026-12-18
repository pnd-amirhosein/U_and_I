import { colors } from './colors';
import { spacing } from './spacing';
import { radii } from './radii';
import { shadows } from './shadows';
import { typography } from './typography';
import { transitions } from './transitions';

// Keep case, insertion order and values of the original public CSS names.
export function flattenTokens(families: Record<string, unknown>): Map<string, string> {
    const result = new Map<string, string>();
    const active = new Set<object>();
    function visit(value: unknown, path: string): void {
        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            if (active.has(value)) throw new Error(`Cyclic token object: ${path}`);
            active.add(value);
            const entries = Object.entries(value);
            if (!entries.length) throw new Error(`Empty token group: ${path}`);
            for (const [key, child] of entries) {
                if (!/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(key)) throw new Error(`Invalid token key: ${key}`);
                visit(child, path ? `${path}-${key}` : key);
            }
            active.delete(value);
            return;
        }
        const name = `--${path}`;
        if (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value))) {
            throw new Error(`Invalid token value: ${name}`);
        }
        const text = String(value);
        if (!text.trim() || /[;{}\r\n]/.test(text) || /!important/i.test(text)) throw new Error(`Invalid token value: ${name}`);
        if (result.has(name)) throw new Error(`Duplicate flattened token: ${name}`);
        result.set(name, text);
    }
    visit(families, '');
    return result;
}

export function renderPrimitiveTokens(): string {
    const tokens = flattenTokens({ color: colors, space: spacing, radius: radii, shadow: shadows, font: typography, transition: transitions });
    return `:root {\n${Array.from(tokens, ([name, value]) => `  ${name}: ${value};\n`).join('')}}\n`;
}
