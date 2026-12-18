# Custom branding (EUI-4.07, v0.0.33)

The existing `@ilecy/ensemble-ui/theme` entry now exports a pure `createBrandTheme(options: BrandOptions): ThemeOverrides` helper and `getColorContrast(foreground, background): number`. Neither needs the DOM. Existing default palette values and all 199 token names are unchanged.

```ts
import { createBrandTheme, createThemeController, getColorContrast } from '@ilecy/ensemble-ui/theme';

const brand = createBrandTheme({ primary: '#6750A4', secondary: '#0D9488' });
const theme = createThemeController(document.documentElement);
theme.apply({ ...brand, '--eui-button-radius': '12px' });
theme.setScheme('dark'); // independent of branding
console.log(getColorContrast('#fff', '#6750A4'));
theme.reset(); // restores prior inline values, leaves appearance selected
```

## Generation contract

`BrandOptions` accepts optional `primary` and `secondary` anchors, each an opaque `#RGB` or `#RRGGBB` string (trimmed, case insensitive), and optional boolean `linkInfo`, `linkSuccess` (both false by default). Invalid anchors/flags throw before a map is returned; linking requires its corresponding anchor. Empty options produce an empty map. Each call creates an independent plain object; neither the options nor library defaults are mutated. Generated colors are uppercase six-digit hex.

The deterministic generator interpolates encoded sRGB channels toward white or black and rounds to the nearest integer. This follows the existing palette families, not a perceptually uniform color scale.

| Shade | Primary / Info | Secondary / Success |
|---|---|---|
| 50 | not present | 70% white |
| 100 | 80% white | 60% white |
| 200 | 30% white | 30% white |
| 300 | original anchor | original anchor |
| 400 | 40% black | 40% black |
| 500 | not present | 70% black |

A supplied Primary adds its four primitive colors and `--eui-action-primary-hover` set to shade 400. This intentionally uses a darker branded hover instead of the legacy green hover. A supplied Secondary adds six primitive colors. Other semantic and component hooks are not set, so existing local fallback behavior continues. Info and Success are separate literal palettes; linking adds four/six matching overrides, not global CSS aliases. Warning, Danger, Neutral, typography, spacing and radii are not generated. Secondary also drives existing progress and other legacy accents. Generate a map only when explicitly requested; applying a brand using the default anchors is not equivalent to reset (hover differs, and some rounded shades can differ). `theme.reset()` restores the actual original values.

## Ownership, scope and precedence

Use one controller per target. `apply()` replaces the controller's owned map, rather than merging with its previous map. Spread the generated map first, then intentional manual overrides. Omit a linked family on the next apply to restore its prior inline declarations. Existing higher-layer component and semantic overrides may still take precedence over generated primitive colors. The helper does not create a controller, change appearance, persist settings, inject CSS, or add tokens. Scoped branding and open popup updates use the existing controller/overlay bridge; no new lifecycle is required.

## Contrast

`getColorContrast()` accepts two opaque hex colors and returns their WCAG relative-luminance ratio (1–21), unrounded. Compare the full result against the intended threshold, not a rounded display. For example, 4.5:1 is the usual WCAG AA minimum for normal-size text. Brand generation does not automatically alter the chosen anchor or text color. It does not guarantee contrast for all states, backgrounds, status colors, transparency or other CSS overrides. Evaluate actual rendered foreground/background pairs, including hover/active, disabled states and both schemes, before shipping. The playground reports the lower white-on-primary and white-on-generated-hover ratio, not a full accessibility audit. Its display can become stale after subsequent manual edits; it describes the generated palette at the time of application.

## Showcase usage

All four playgrounds provide Primary and Secondary color inputs and opt-in links. Generate & apply replaces current token overrides while keeping the selected appearance. Every generated shade can be edited in the token selector or individually removed from the inspector. Presets and reset still work; reset clears applied branding, not the native form's draft colors. The editor uses native controls and does not change library styles. Rebuild the library before running the four consumer applications.
