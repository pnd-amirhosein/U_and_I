import { typographyDefaults } from './tokenNames.js';
import type { ThemeOverrides, ThemeTokenName } from './themeRuntime.js';

/** Scale the existing EUI typography roles, without changing root rem units. */
export interface TypographyOptions {
    readonly fontFamily?: string;
    /** Multiplier for all fifteen font-size tokens (0.75–1.5). */
    readonly scale?: number;
    /** Add to all twelve weights (-200–200); clamp results to 100–900. */
    readonly weightOffset?: number;
}

/** Pure override-map generator. CSS grammar and font availability remain browser concerns. */
export function createTypographyTheme(options: TypographyOptions): ThemeOverrides {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Expected typography options.');
    const { fontFamily, scale, weightOffset } = options;
    if (fontFamily !== undefined && (typeof fontFamily !== 'string' || !fontFamily.trim() || /[;{}!\x00-\x1f\x7f]/.test(fontFamily))) {
        throw new TypeError('Expected a non-empty CSS font family stack.');
    }
    if (scale !== undefined && (!Number.isFinite(scale) || scale < 0.75 || scale > 1.5)) {
        throw new RangeError('Typography scale must be between 0.75 and 1.5.');
    }
    if (weightOffset !== undefined && (!Number.isInteger(weightOffset) || weightOffset < -200 || weightOffset > 200)) {
        throw new RangeError('Typography weight offset must be an integer between -200 and 200.');
    }
    const result: Partial<Record<ThemeTokenName, string>> = {};
    if (fontFamily !== undefined) result['--font-all-fontFamily'] = fontFamily.trim();
    for (const [name, value] of Object.entries(typographyDefaults)) {
        const token = name as ThemeTokenName;
        if (name.endsWith('-fontSize') && scale !== undefined) {
            // Preserve legacy rem-based Button sizes, including their root-size dependence.
            const unit = value.endsWith('rem') ? 'rem' : 'px';
            const precision = unit === 'rem' ? 1000000 : 100;
            result[token] = `${Math.round(parseFloat(value) * scale * precision) / precision}${unit}`;
        } else if (name.endsWith('-fontWeight') && weightOffset !== undefined) {
            result[token] = String(Math.max(100, Math.min(900, Number(value) + weightOffset)));
        }
    }
    return result;
}
