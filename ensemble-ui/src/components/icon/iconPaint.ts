import type { IconType } from '../../../packages/core/utils/helpers/types';

// These bundled logos intentionally use their original brand colors and masks.
const brandIcons = new Set(['angular', 'figma', 'javascript', 'react', 'typescript', 'vue']);

/**
 * Restore inherited paint for the bundled monochrome SVGs without touching
 * their geometry, masks, explicit no-fill regions or original source assets.
 * This only processes trusted registry SVG strings, not arbitrary user SVG.
 */
export function inheritIconPaint(svg: string, name: string, type: IconType): string {
    if (!svg || brandIcons.has(name)) return svg;

    // Filled variants use the SVG's fill, which component/consumer CSS can
    // override (e.g. the hidden checkmark in an unselected dropdown item).
    const outline = type === 'outline';
    const inheritedSvg = outline ? svg : svg.replace(/^<svg\b[^>]*>/, root =>
        root.replace(/\sfill="none"/, ' fill="currentColor"'),
    );

    // Only replace the monochrome paints used by the existing icon collection.
    // Outline SVGs retain fill="none"; explicitly filled outline details and
    // strokes instead use the inherited text color directly.
    return inheritedSvg.replace(/(\s)(fill|stroke)="(?:#0f172a|#111827|black)"/gi,
        (_, space: string, attribute: string) => {
            const paint = attribute.toLowerCase() === 'stroke' || outline ? 'currentColor' : 'inherit';
            return `${space}${attribute}="${paint}"`;
        },
    );
}
