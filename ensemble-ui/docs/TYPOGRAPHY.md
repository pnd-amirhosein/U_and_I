# Typography and font configuration (EUI-4.08)

The original 25 typography primitives are unchanged. EUI-5.05 adds three Button size-only primitives, bringing the inventory to one font family stack, fifteen size tokens and twelve weight tokens. The existing Hubot Sans / Yekan Bakh stack remains the default. The runtime defaults are generated from `tokens.scss` by `generate-theme-token-names.mjs`, rather than maintaining an independent scale.

## Runtime configuration

```ts
import { createThemeController, createBrandTheme, createTypographyTheme } from 'ensemble-ui/theme';

const theme = createThemeController(document.documentElement);
theme.apply({
    ...createBrandTheme({ primary: '#6750A4' }),
    ...createTypographyTheme({
        fontFamily: 'system-ui, "Yekan Bakh", sans-serif',
        scale: 1.25,
        weightOffset: 100,
    }),
    '--font-caption-fontSize': '14px',
});
theme.setScheme('dark');
```

`createTypographyTheme()` returns a fresh `ThemeOverrides` map, not a controller. It does not read DOM globals, load fonts or change document direction. Omitted options produce no override for that category. `scale` accepts finite values from 0.75 to 1.5 and multiplies each canonical size (pixel values rounded to two decimal places, rem values to six decimal places). `weightOffset` accepts integers from -200 to 200 and shifts each canonical weight, clamped to 100–900. A neutral scale of 1 or offset of 0 explicitly returns the canonical sizes or weights; `{}` returns no overrides. The bounds are design safeguards, not guarantees of layout or accessibility. Raw token overrides remain possible.

The family option is a nonempty CSS family stack; the pure helper rejects control characters and declaration delimiters, but cannot fully validate CSS or font availability without a browser. Use valid CSS, and load custom faces in the application. The showcase additionally uses `CSS.supports('font-family', value)`. Retain suitable fallback fonts for the scripts your application displays.

## Existing roles

| Role | Size | Weight |
|---|---:|---:|
| h1 | 48px | 700 |
| h2 | 36px | 600 |
| h3 | 24px | 600 |
| h4 | 20px | 600 |
| h5 | 16px | 500 |
| h6 | 14px | 500 |
| paragraph | 14px | 400 |
| form | 16px | 400 |
| caption | 12px | 400 |
| button | 14px | 600 |
| buttonSm | 0.6rem | inherits button weight |
| buttonMd | 0.875rem | inherits button weight |
| buttonLg | 1.1rem | inherits button weight |
| smallButton | 12px | 300 |
| nav | 14px | 500 |

Use the existing `--font-<role>-fontSize` and `--font-<role>-fontWeight` names for individual overrides. This is a role scale, not a root font-size change; spacing/radii in rem and CSS that does not consume typography tokens are unchanged. Explicit native/custom Button sizes use the three new size tokens and retain their relative root-size behavior. Some roles are available for consumer use but not currently referenced by the core.

## Scope and ownership

The global stylesheet consumes `--font-all-fontFamily` on `body`. For a controller on a nested HTML element, supplying that token also temporarily applies `font-family: var(--font-all-fontFamily)` to the target, restoring the original inline declaration and priority on omission, reset or disposal, subject to the existing external-write ownership rules. An explicit descendant font-family still takes precedence through ordinary inheritance. For CSS-only scoped changes, set both the token and the font-family declaration on the scope.

The six body-mounted overlay paths now also mirror the trigger's computed font family when it differs from the destination parent and the popup has no detected local family override. As with other mirrored tokens, call `refresh()` after application-owned CSS changes while open; cleanup restores mirrored declarations. A popup-local stylesheet declaration identical to the inherited computed value cannot always be distinguished from inheritance. Arbitrary font shorthand, line height, letter spacing, and unregistered inherited properties are not mirrored.

Day and Week Calendar views observe the first hour label and, in Day view, the month-card container. They recalculate event pixel geometry on size changes and document theme notifications. The observer/listener lifetime is reset on reconnection and cleared on disconnection. Without ResizeObserver the initial measurement and theme-change measurement still work; other geometry changes may require refresh/reopening. Existing hour slot formula remains `4.5 * --font-form-fontSize`.

## Showcases

Each playground accepts a family stack (blank restores default family), size percentage (75–150), and weight offset (-200–200). Applying replaces only typography overrides, keeping colors, radii, scheme, and other tokens. Reset typography removes the 28 typography keys from the playground map; presets/brand generation still replace the entire map as before. Form fields are draft settings, not live computed-value inspectors; the applied override list is authoritative. All 28 typography names are available in the manual token editor, with an English and Persian preview. Changing typography does not change the document direction. Use `lang` and `dir` appropriately in application markup.

## Font distribution and limitations

No font files, font-face declarations, URLs or font dependencies are changed in this release. Existing Hubot Sans and Yekan Bakh assets are not replaced. The Yekan Bakh stylesheet header identifies the font as proprietary and contains an unfilled license placeholder; confirm redistribution rights before public distribution or replace the asset with an appropriately licensed alternative. This task does not verify licenses or redistribute separate font files. Applications should manage custom font loading and check glyph coverage, actual weights and fallback behavior. Large fonts can still cause clipping in fixed-size controls (including Side Nav’s fixed hover width and initialization-time width measurements); comprehensive responsive/accessibility hardening remains later roadmap work.
