import type { ThemeOverrides, ThemeTokenName } from './themeRuntime.js';

/** Brand anchors are opaque #RGB or #RRGGBB colors. Omitted families are untouched. */
export interface BrandOptions {
    readonly primary?: string;
    readonly secondary?: string;
    readonly linkInfo?: boolean;
    readonly linkSuccess?: boolean;
}

type RGB = readonly [number, number, number];

function parseHex(color: string): RGB {
    if (typeof color !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color.trim())) {
        throw new TypeError('Expected an opaque hex color (#RGB or #RRGGBB).');
    }
    let hex = color.trim().slice(1);
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
}

function mix(rgb: RGB, target: number, amount: number): string {
    return '#' + rgb.map(channel => Math.round(channel + (target - channel) * amount)
        .toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** A pure, reusable override map. Does not read the DOM or change the default registry. */
export function createBrandTheme(options: BrandOptions): ThemeOverrides {
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Expected brand options.');
    const { primary, secondary, linkInfo = false, linkSuccess = false } = options;
    if (typeof linkInfo !== 'boolean' || typeof linkSuccess !== 'boolean') throw new TypeError('Brand links must be boolean.');
    if (linkInfo && primary === undefined) throw new TypeError('Linking Info requires a Primary color.');
    if (linkSuccess && secondary === undefined) throw new TypeError('Linking Success requires a Secondary color.');
    const result: Partial<Record<ThemeTokenName, string>> = {};
    if (primary !== undefined) {
        const rgb = parseHex(primary);
        const palette = { 100: mix(rgb, 255, .8), 200: mix(rgb, 255, .3), 300: mix(rgb, 255, 0), 400: mix(rgb, 0, .4) };
        for (const shade of [100, 200, 300, 400] as const) {
            result[`--color-primary-${shade}`] = palette[shade];
            if (linkInfo) result[`--color-info-${shade}`] = palette[shade];
        }
        // An explicitly generated brand uses its own darker hover, not the legacy secondary hover.
        result['--eui-action-primary-hover'] = palette[400];
    }
    if (secondary !== undefined) {
        const rgb = parseHex(secondary);
        const palette = { 50: mix(rgb, 255, .7), 100: mix(rgb, 255, .6), 200: mix(rgb, 255, .3),
            300: mix(rgb, 255, 0), 400: mix(rgb, 0, .4), 500: mix(rgb, 0, .7) };
        for (const shade of [50, 100, 200, 300, 400, 500] as const) {
            result[`--color-secondary-${shade}`] = palette[shade];
            if (linkSuccess) result[`--color-success-${shade}`] = palette[shade];
        }
    }
    return result;
}

/** WCAG relative-luminance contrast ratio for two opaque sRGB hex colors (1–21). */
export function getColorContrast(foreground: string, background: string): number {
    const luminance = (color: string) => {
        const [r, g, b] = parseHex(color).map(channel => {
            const srgb = channel / 255;
            return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
        });
        return .2126 * r + .7152 * g + .0722 * b;
    };
    const a = luminance(foreground), b = luminance(background);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
