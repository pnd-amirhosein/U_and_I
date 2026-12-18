# Token and style reference (EUI-10.06, v0.0.94)

Ensemble UI exposes 94 primitive definitions, 52 semantic roles, 117 component hooks and one optional external hook. The public metadata catalog describes these 264 runtime-supported names and the static token usage of all 39 registrations. These are existing customization contracts, not new CSS aliases or new runtime APIs.

## Choose the narrowest appropriate layer

| Layer | Use | Example |
| --- | --- | --- |
| Primitive | Shared palette/scale values | `--color-primary-300` |
| Semantic | A design role across consumers | `--eui-action-primary` |
| Component | A particular component family/state | `--eui-button-primary-color` |
| External | Optional icon foreground | `--icon-color` |

A component hook wins over a semantic hook, then the active scheme's primitive fallback is used. Some component hooks reference a primitive directly. The hooks are intentionally not declared as global root aliases; their fallback expressions resolve at the usage site. Normal CSS cascade and inheritance still apply, including inherited higher-layer hooks. Set a component hook to `initial` in a narrower scope to resume fallback behavior. Override a primitive only when the broader effects are desired. A registry mapping is not a guarantee of effective computed color or that every visual state uses the same declaration.

```css
/* Shared design role, scoped to a feature. */
.billing { --eui-action-primary: #6750A4; }
/* Narrow override; normal inheritance can affect nested buttons too. */
.billing eui-button.confirm { --eui-button-primary-color: #0D9488; }
.billing eui-input { --eui-input-radius: 12px; }
```

The default primary hover is intentionally secondary green (`--color-secondary-300`), not a darker primary shade. When branding a primary action, consider its hover, active, focus, disabled and text contrast states independently. `createBrandTheme` supplies a branded primary-hover override; it does not guarantee contrast. See [CUSTOM-BRANDING.md](CUSTOM-BRANDING.md).

## Runtime integration

Import `@ilecy/ensemble-ui/styles.css` and register components as usual. The independent `@ilecy/ensemble-ui/theme` entry can be imported without DOM globals; create the controller on a mounted target. One controller per target. Apply a complete owned map, rather than calling apply repeatedly for individual additions. Use CSS strings with appropriate units; validation does not certify CSS grammar or accessibility.

```ts
import { createThemeController, createBrandTheme, createTypographyTheme } from '@ilecy/ensemble-ui/theme';

const theme = createThemeController(document.documentElement);
theme.apply({
  ...createBrandTheme({ primary: '#6750A4' }),
  ...createTypographyTheme({ scale: 1.1 }),
  '--eui-button-radius': '12px',
});
theme.setScheme('dark');
// During teardown:
theme.dispose();
```

`reset()` restores token declarations only; `resetScheme()` restores the previous document appearance; `dispose()` releases ownership of both. Scoped controllers cannot set the document scheme. `light`, `dark`, `system` are document-wide appearance modes, independent of scoped token overrides. A controller preserves later external edits where ownership can be distinguished. See [RUNTIME-THEMES.md](RUNTIME-THEMES.md) and [COLOR-SCHEMES.md](COLOR-SCHEMES.md).

The six body-mounted popup paths bridge registered tokens, font family and direction from the trigger, not arbitrary CSS. Manual stylesheet/class changes while open require `refresh()` or reopening. Explicit popup-local overrides may take precedence. Reopen after moving the trigger to a different ancestor chain. Test both schemes, popup open/close, nested scopes and reset.

## Typography, direction and style boundaries

The font stack, sizes and weights are primitives. `createTypographyTheme` supports `fontFamily`, `scale` (0.75–1.5) and `weightOffset` (integer -200–200); the generated size map preserves px/rem units. The helper does not load fonts or change document direction. Check overflow, wrapping, zoom, focus visibility and Calendar geometry with non-default fonts. See [TYPOGRAPHY.md](TYPOGRAPHY.md).

Use HTML `dir="rtl"` or `dir="ltr"` for native direction inheritance and mirrored artwork. Side Nav retains its explicit `direction` prop. Direction does not change locale/calendar system. See [CSS-RTL.md](CSS-RTL.md).

Use props for supported behavior and variants, slots for content, documented custom properties for customization, and application-owned classes for layout. `styleValue` and `nativeAttrs` target the component's rendered element according to its contract; do not assume every prop reaches the host or permits overriding owned interaction attributes. Internal selectors and measured custom properties are not stable theme hooks. In particular, Side Nav writes `--snv-rail-width`, `--snv-available-width`, `--snv-expanded-width` and `--snv-panel-edges` at runtime. Do not override them via the theme API. `--icon-color` is the supported optional external override and falls back to inherited color. Card and Side Nav documented content classes are composition contracts; see [SLOT-COMPOSITION-REFERENCE.md](SLOT-COMPOSITION-REFERENCE.md). Checkbox's shadow boundary differs from the other components; do not rely on global internal selectors piercing it.

## Machine-readable reference

Read `@ilecy/ensemble-ui/metadata/manifest.json` using your build tool's JSON support. The existing schema-1 `components[tag].tokens` remains unchanged: each literal token name and its known light fallback expression, when defined. Nested fallback references are listed individually. The optional new `tokenCatalog` maps a custom-property name to `ManifestTokenDefinition`, a discriminated union defined by `layer`. A primitive has `value`; a semantic role has `lightPrimitive` and `darkPrimitive`; a component hook has those two primitive endpoints plus its immediate `fallback` and `ownerDirectory`; external hooks have no invented default. Descriptions are derived from canonical role names, not separate hand-maintained assertions about every selector/state.

`components[tag].styleContract` records associated literal stylesheet paths and references outside the 263 generated definitions. `unregistered` classifies each as `external` (supported external), `local` (declaration found in associated source), or `unknown` (unclassified reference). `allOccurrencesHaveFallback` means every literal `var()` occurrence in that component has a fallback, not that the cascade will always resolve the variable. The four local Side Nav references are retained with false fallback flags. Unknown unregistered references fail verification; local declarations are not advertised as public APIs. The scanner follows the existing shared popup/text-control mixins, not arbitrary Sass evaluation or transitive child component styling. Catalog endpoints are registry defaults, not computed styles.

`npm run verify:metadata` rescans literal references and compares the catalog, token records and style contracts; `npm run verify:tokens` separately enforces registry integrity, fallback-chain and generated-asset parity. `npm run --silent audit:metadata > metadata-audit-094.json` reports the new `tokenReference` results. A fresh compiled browser build and visual/contrast verification remain separate gates.

## Complete canonical reference

The following inventory is a snapshot of the v0.0.94 generated catalog; canonical source and metadata verification are authoritative for later versions.

### Primitive tokens

| Name | Default CSS value | Description |
| --- | --- | --- |
| `--color-danger-100` | `#FEDBDB` | Danger 100 palette shade. |
| `--color-danger-200` | `#FF7777` | Danger 200 palette shade. |
| `--color-danger-300` | `#FF4444` | Danger 300 palette shade. |
| `--color-danger-400` | `#CC3333` | Danger 400 palette shade. |
| `--color-info-100` | `#CCE0FF` | Info 100 palette shade. |
| `--color-info-200` | `#4D94FF` | Info 200 palette shade. |
| `--color-info-300` | `#0066FF` | Info 300 palette shade. |
| `--color-info-400` | `#003D99` | Info 400 palette shade. |
| `--color-neutral-100` | `#F5F5F5` | Neutral 100 palette shade. |
| `--color-neutral-150` | `#E0E0E0` | Neutral 150 palette shade. |
| `--color-neutral-200` | `#CCCCCC` | Neutral 200 palette shade. |
| `--color-neutral-300` | `#999999` | Neutral 300 palette shade. |
| `--color-neutral-400` | `#666666` | Neutral 400 palette shade. |
| `--color-neutral-50` | `#FFFFFF` | Neutral 50 palette shade. |
| `--color-neutral-500` | `#444444` | Neutral 500 palette shade. |
| `--color-neutral-600` | `#2C2C2C` | Neutral 600 palette shade. |
| `--color-neutral-700` | `#262626` | Neutral 700 palette shade. |
| `--color-neutral-75` | `#FCFCFC` | Neutral 75 palette shade. |
| `--color-neutral-800` | `#1F1F1F` | Neutral 800 palette shade. |
| `--color-neutral-900` | `#1E1E1E` | Neutral 900 palette shade. |
| `--color-primary-100` | `#CCE0FF` | Primary 100 palette shade. |
| `--color-primary-200` | `#4D94FF` | Primary 200 palette shade. |
| `--color-primary-300` | `#0066FF` | Primary 300 palette shade. |
| `--color-primary-400` | `#003D99` | Primary 400 palette shade. |
| `--color-secondary-100` | `#BFE5C6` | Secondary 100 palette shade. |
| `--color-secondary-200` | `#8FD29C` | Secondary 200 palette shade. |
| `--color-secondary-300` | `#5FBE71` | Secondary 300 palette shade. |
| `--color-secondary-400` | `#397244` | Secondary 400 palette shade. |
| `--color-secondary-50` | `#CFECD4` | Secondary 50 palette shade. |
| `--color-secondary-500` | `#1C3922` | Secondary 500 palette shade. |
| `--color-success-100` | `#BFE5C6` | Success 100 palette shade. |
| `--color-success-200` | `#8FD29C` | Success 200 palette shade. |
| `--color-success-300` | `#5FBE71` | Success 300 palette shade. |
| `--color-success-400` | `#397244` | Success 400 palette shade. |
| `--color-success-50` | `#CFECD4` | Success 50 palette shade. |
| `--color-success-500` | `#1C3922` | Success 500 palette shade. |
| `--color-warning-100` | `#FFF3CC` | Warning 100 palette shade. |
| `--color-warning-200` | `#FFD966` | Warning 200 palette shade. |
| `--color-warning-300` | `#FFBB33` | Warning 300 palette shade. |
| `--color-warning-400` | `#CC9900` | Warning 400 palette shade. |
| `--font-all-fontFamily` | `"Hubot Sans", "Yekan Bakh", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` | All font family stack. |
| `--font-button-fontSize` | `14px` | Button font size. |
| `--font-button-fontWeight` | `600` | Button font weight. |
| `--font-buttonLg-fontSize` | `1.1rem` | Button lg font size. |
| `--font-buttonMd-fontSize` | `0.875rem` | Button md font size. |
| `--font-buttonSm-fontSize` | `0.6rem` | Button sm font size. |
| `--font-caption-fontSize` | `12px` | Caption font size. |
| `--font-caption-fontWeight` | `400` | Caption font weight. |
| `--font-form-fontSize` | `16px` | Form font size. |
| `--font-form-fontWeight` | `400` | Form font weight. |
| `--font-h1-fontSize` | `48px` | H1 font size. |
| `--font-h1-fontWeight` | `700` | H1 font weight. |
| `--font-h2-fontSize` | `36px` | H2 font size. |
| `--font-h2-fontWeight` | `600` | H2 font weight. |
| `--font-h3-fontSize` | `24px` | H3 font size. |
| `--font-h3-fontWeight` | `600` | H3 font weight. |
| `--font-h4-fontSize` | `20px` | H4 font size. |
| `--font-h4-fontWeight` | `600` | H4 font weight. |
| `--font-h5-fontSize` | `16px` | H5 font size. |
| `--font-h5-fontWeight` | `500` | H5 font weight. |
| `--font-h6-fontSize` | `14px` | H6 font size. |
| `--font-h6-fontWeight` | `500` | H6 font weight. |
| `--font-nav-fontSize` | `14px` | Nav font size. |
| `--font-nav-fontWeight` | `500` | Nav font weight. |
| `--font-paragraph-fontSize` | `14px` | Paragraph font size. |
| `--font-paragraph-fontWeight` | `400` | Paragraph font weight. |
| `--font-smallButton-fontSize` | `12px` | Small button font size. |
| `--font-smallButton-fontWeight` | `300` | Small button font weight. |
| `--radius-2xl` | `12px` | Corner radius scale: 2xl. |
| `--radius-3xl` | `16px` | Corner radius scale: 3xl. |
| `--radius-4xl` | `20px` | Corner radius scale: 4xl. |
| `--radius-5xl` | `24px` | Corner radius scale: 5xl. |
| `--radius-full` | `9999px` | Corner radius scale: full. |
| `--radius-lg` | `8px` | Corner radius scale: lg. |
| `--radius-md` | `4px` | Corner radius scale: md. |
| `--radius-none` | `0px` | Corner radius scale: none. |
| `--radius-sm` | `2px` | Corner radius scale: sm. |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.15)` | Shadow elevation scale: lg. |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Shadow elevation scale: md. |
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Shadow elevation scale: sm. |
| `--space-2xl` | `1rem` | Spacing scale: 2xl. |
| `--space-3xl` | `1.5rem` | Spacing scale: 3xl. |
| `--space-4xl` | `2rem` | Spacing scale: 4xl. |
| `--space-5xl` | `2.5rem` | Spacing scale: 5xl. |
| `--space-full` | `9999px` | Spacing scale: full. |
| `--space-lg` | `0.5rem` | Spacing scale: lg. |
| `--space-md` | `0.381rem` | Spacing scale: md. |
| `--space-none` | `0` | Spacing scale: none. |
| `--space-sm` | `0.256rem` | Spacing scale: sm. |
| `--space-xl` | `0.75rem` | Spacing scale: xl. |
| `--space-xs` | `0.125rem` | Spacing scale: xs. |
| `--transition-fast` | `0.15s ease-in-out` | Transition timing and easing: fast. |
| `--transition-normal` | `0.3s ease-in-out` | Transition timing and easing: normal. |
| `--transition-slow` | `0.5s ease-in-out` | Transition timing and easing: slow. |

### Semantic tokens

| Name | Light primitive | Dark primitive |
| --- | --- | --- |
| `--eui-action-active-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-action-danger` | `--color-danger-300` | `--color-danger-300` |
| `--eui-action-danger-hover` | `--color-danger-400` | `--color-danger-400` |
| `--eui-action-info` | `--color-info-300` | `--color-info-300` |
| `--eui-action-info-hover` | `--color-info-400` | `--color-info-400` |
| `--eui-action-neutral-active` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-action-neutral-border` | `--color-neutral-300` | `--color-neutral-400` |
| `--eui-action-neutral-hover` | `--color-neutral-100` | `--color-neutral-700` |
| `--eui-action-neutral-text` | `--color-neutral-500` | `--color-neutral-200` |
| `--eui-action-primary` | `--color-primary-300` | `--color-primary-300` |
| `--eui-action-primary-hover` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-action-success` | `--color-success-300` | `--color-success-300` |
| `--eui-action-success-hover` | `--color-success-400` | `--color-success-400` |
| `--eui-action-warning` | `--color-warning-300` | `--color-warning-300` |
| `--eui-action-warning-hover` | `--color-warning-400` | `--color-warning-400` |
| `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-border-subtle` | `--color-neutral-200` | `--color-neutral-600` |
| `--eui-field-invalid` | `--color-danger-400` | `--color-danger-200` |
| `--eui-field-valid` | `--color-success-400` | `--color-success-200` |
| `--eui-focus-border` | `--color-primary-300` | `--color-primary-300` |
| `--eui-popup-border` | `--color-neutral-500` | `--color-neutral-500` |
| `--eui-popup-hover-background` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-popup-hover-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-selection-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-selection-disabled-surface` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-selection-surface` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-selection-text` | `--color-secondary-500` | `--color-neutral-50` |
| `--eui-status-danger-surface` | `--color-danger-100` | `--color-danger-400` |
| `--eui-status-danger-text` | `--color-neutral-800` | `--color-neutral-50` |
| `--eui-status-info-surface` | `--color-info-100` | `--color-info-400` |
| `--eui-status-info-text` | `--color-info-400` | `--color-info-100` |
| `--eui-status-pending-surface` | `--color-neutral-200` | `--color-neutral-400` |
| `--eui-status-pending-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-status-primary-surface` | `--color-primary-100` | `--color-primary-400` |
| `--eui-status-primary-text` | `--color-primary-400` | `--color-primary-100` |
| `--eui-status-success-surface` | `--color-success-100` | `--color-success-400` |
| `--eui-status-success-text` | `--color-success-500` | `--color-neutral-50` |
| `--eui-status-warning-surface` | `--color-warning-100` | `--color-warning-400` |
| `--eui-status-warning-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-surface` | `--color-neutral-50` | `--color-neutral-900` |
| `--eui-surface-accent` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-surface-disabled` | `--color-neutral-200` | `--color-neutral-800` |
| `--eui-surface-hover` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-surface-hover-strong` | `--color-neutral-100` | `--color-neutral-700` |
| `--eui-surface-muted` | `--color-neutral-200` | `--color-neutral-600` |
| `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-text-accent` | `--color-secondary-400` | `--color-secondary-300` |
| `--eui-text-disabled` | `--color-neutral-300` | `--color-neutral-500` |
| `--eui-text-muted` | `--color-neutral-400` | `--color-neutral-300` |
| `--eui-text-secondary` | `--color-neutral-800` | `--color-neutral-100` |
| `--eui-track` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-track-fill` | `--color-secondary-300` | `--color-secondary-300` |

### Component tokens

| Name | Immediate fallback | Light primitive | Dark primitive |
| --- | --- | --- | --- |
| `--eui-badge-danger-background` | `--eui-status-danger-surface` | `--color-danger-100` | `--color-danger-400` |
| `--eui-badge-danger-text` | `--eui-status-danger-text` | `--color-neutral-800` | `--color-neutral-50` |
| `--eui-badge-pending-background` | `--eui-status-pending-surface` | `--color-neutral-200` | `--color-neutral-400` |
| `--eui-badge-pending-text` | `--eui-status-pending-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-badge-primary-background` | `--eui-status-primary-surface` | `--color-primary-100` | `--color-primary-400` |
| `--eui-badge-primary-text` | `--eui-status-primary-text` | `--color-primary-400` | `--color-primary-100` |
| `--eui-badge-success-background` | `--eui-status-success-surface` | `--color-success-100` | `--color-success-400` |
| `--eui-badge-success-text` | `--eui-status-success-text` | `--color-success-500` | `--color-neutral-50` |
| `--eui-badge-text-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-badge-warning-background` | `--eui-status-warning-surface` | `--color-warning-100` | `--color-warning-400` |
| `--eui-badge-warning-text` | `--eui-status-warning-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-breadcrumb-current-text` | `--eui-text-accent` | `--color-secondary-400` | `--color-secondary-300` |
| `--eui-breadcrumb-hover-background` | `--eui-surface-hover` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-breadcrumb-radius` | `--radius-md` | `--radius-md` | `--radius-md` |
| `--eui-button-active-text` | `--eui-action-active-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-button-danger-color` | `--eui-action-danger` | `--color-danger-300` | `--color-danger-300` |
| `--eui-button-danger-hover` | `--eui-action-danger-hover` | `--color-danger-400` | `--color-danger-400` |
| `--eui-button-disabled-background` | `--eui-surface-disabled` | `--color-neutral-200` | `--color-neutral-800` |
| `--eui-button-disabled-text` | `--eui-text-disabled` | `--color-neutral-300` | `--color-neutral-500` |
| `--eui-button-info-color` | `--eui-action-info` | `--color-info-300` | `--color-info-300` |
| `--eui-button-info-hover` | `--eui-action-info-hover` | `--color-info-400` | `--color-info-400` |
| `--eui-button-neutral-active` | `--eui-action-neutral-active` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-button-neutral-border` | `--eui-action-neutral-border` | `--color-neutral-300` | `--color-neutral-400` |
| `--eui-button-neutral-hover` | `--eui-action-neutral-hover` | `--color-neutral-100` | `--color-neutral-700` |
| `--eui-button-neutral-text` | `--eui-action-neutral-text` | `--color-neutral-500` | `--color-neutral-200` |
| `--eui-button-primary-color` | `--eui-action-primary` | `--color-primary-300` | `--color-primary-300` |
| `--eui-button-primary-hover` | `--eui-action-primary-hover` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-button-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-button-success-color` | `--eui-action-success` | `--color-success-300` | `--color-success-300` |
| `--eui-button-success-hover` | `--eui-action-success-hover` | `--color-success-400` | `--color-success-400` |
| `--eui-button-warning-color` | `--eui-action-warning` | `--color-warning-300` | `--color-warning-300` |
| `--eui-button-warning-hover` | `--eui-action-warning-hover` | `--color-warning-400` | `--color-warning-400` |
| `--eui-card-background` | `--eui-surface-accent` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-card-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-card-text` | `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-checkbox-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-checkbox-focus-color` | `--eui-focus-border` | `--color-primary-300` | `--color-primary-300` |
| `--eui-checkbox-radius` | `--radius-md` | `--radius-md` | `--radius-md` |
| `--eui-checkbox-selected-color` | `--eui-selection-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-chips-chip-background` | `--eui-selection-surface` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-chips-chip-text` | `--eui-selection-text` | `--color-secondary-500` | `--color-neutral-50` |
| `--eui-chips-counter-background` | `--eui-status-primary-surface` | `--color-primary-100` | `--color-primary-400` |
| `--eui-chips-counter-text` | `--eui-status-primary-text` | `--color-primary-400` | `--color-primary-100` |
| `--eui-chips-radius` | `--radius-md` | `--radius-md` | `--radius-md` |
| `--eui-color-picker-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-color-picker-popup-background` | `--eui-surface` | `--color-neutral-50` | `--color-neutral-900` |
| `--eui-color-picker-popup-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-color-picker-popup-text` | `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-datepicker-popup-background` | `--eui-surface` | `--color-neutral-50` | `--color-neutral-900` |
| `--eui-datepicker-popup-border` | `--eui-popup-border` | `--color-neutral-500` | `--color-neutral-500` |
| `--eui-datepicker-popup-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-datepicker-popup-text` | `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-dialogue-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-dialogue-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-empty-state-gap` | `--space-3xl` | `--space-3xl` | `--space-3xl` |
| `--eui-feed-description-text` | `--eui-text-muted` | `--color-neutral-400` | `--color-neutral-300` |
| `--eui-feed-marker-background` | `--eui-surface-muted` | `--color-neutral-200` | `--color-neutral-600` |
| `--eui-input-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-input-focus-border` | `--eui-focus-border` | `--color-primary-300` | `--color-primary-300` |
| `--eui-input-invalid-color` | `--eui-field-invalid` | `--color-danger-400` | `--color-danger-200` |
| `--eui-input-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-input-text` | `--eui-text-secondary` | `--color-neutral-800` | `--color-neutral-100` |
| `--eui-input-valid-color` | `--eui-field-valid` | `--color-success-400` | `--color-success-200` |
| `--eui-knob-fill` | `--eui-track-fill` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-knob-track` | `--eui-track` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-knob-value-text` | `--eui-text-accent` | `--color-secondary-400` | `--color-secondary-300` |
| `--eui-paginator-active-color` | `--eui-action-primary` | `--color-primary-300` | `--color-primary-300` |
| `--eui-paginator-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-paginator-hover-background` | `--eui-selection-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-paginator-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-progressbar-fill` | `--eui-track-fill` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-progressbar-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-progressbar-track` | `--eui-track` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-radio-group-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-radio-group-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-radio-group-selected-color` | `--eui-selection-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-side-nav-background` | `--eui-surface` | `--color-neutral-50` | `--color-neutral-900` |
| `--eui-side-nav-border` | `--eui-border-subtle` | `--color-neutral-200` | `--color-neutral-600` |
| `--eui-side-nav-compact-radius` | `--radius-5xl` | `--radius-5xl` | `--radius-5xl` |
| `--eui-side-nav-item-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-side-nav-text` | `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-slider-fill` | `--eui-track-fill` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-slider-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-slider-track` | `--eui-track` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-snackbar-danger-background` | `--eui-status-danger-surface` | `--color-danger-100` | `--color-danger-400` |
| `--eui-snackbar-danger-text` | `--eui-status-danger-text` | `--color-neutral-800` | `--color-neutral-50` |
| `--eui-snackbar-info-background` | `--eui-status-info-surface` | `--color-info-100` | `--color-info-400` |
| `--eui-snackbar-info-text` | `--eui-status-info-text` | `--color-info-400` | `--color-info-100` |
| `--eui-snackbar-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-snackbar-success-background` | `--eui-status-success-surface` | `--color-success-100` | `--color-success-400` |
| `--eui-snackbar-success-text` | `--eui-status-success-text` | `--color-success-500` | `--color-neutral-50` |
| `--eui-snackbar-warning-background` | `--eui-status-warning-surface` | `--color-warning-100` | `--color-warning-400` |
| `--eui-snackbar-warning-text` | `--eui-status-warning-text` | `--color-neutral-800` | `--color-neutral-800` |
| `--eui-stat-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-stat-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-stat-value-text` | `--eui-text-accent` | `--color-secondary-400` | `--color-secondary-300` |
| `--eui-stepper-done-color` | `--eui-selection-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-stepper-progress-color` | `--eui-action-primary` | `--color-primary-300` | `--color-primary-300` |
| `--eui-stepper-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-tab-border` | `--eui-border` | `--color-neutral-200` | `--color-neutral-500` |
| `--eui-tab-disabled-selected-background` | `--eui-selection-disabled-surface` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-tab-disabled-text` | `--eui-text-disabled` | `--color-neutral-300` | `--color-neutral-500` |
| `--eui-tab-hover-background` | `--eui-surface-hover` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-tab-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-tab-selected-background` | `--eui-selection-surface` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-tab-selected-text` | `--eui-selection-text` | `--color-secondary-500` | `--color-neutral-50` |
| `--eui-textarea-border` | `--color-neutral-500` | `--color-neutral-500` | `--color-neutral-500` |
| `--eui-textarea-focus-border` | `--eui-focus-border` | `--color-primary-300` | `--color-primary-300` |
| `--eui-textarea-invalid-color` | `--eui-field-invalid` | `--color-danger-400` | `--color-danger-200` |
| `--eui-textarea-radius` | `--radius-lg` | `--radius-lg` | `--radius-lg` |
| `--eui-textarea-text` | `--eui-text-secondary` | `--color-neutral-800` | `--color-neutral-100` |
| `--eui-textarea-valid-color` | `--eui-field-valid` | `--color-success-400` | `--color-success-200` |
| `--eui-toggle-active-color` | `--eui-action-primary` | `--color-primary-300` | `--color-primary-300` |
| `--eui-toggle-radius` | `--radius-full` | `--radius-full` | `--radius-full` |
| `--eui-tree-muted-text` | `--eui-text-muted` | `--color-neutral-400` | `--color-neutral-300` |
| `--eui-tree-radius` | `--radius-md` | `--radius-md` | `--radius-md` |
| `--eui-tree-text` | `--eui-text-secondary` | `--color-neutral-800` | `--color-neutral-100` |

### External tokens

| Name | Description |
| --- | --- |
| `--icon-color` | Optional icon foreground override; inherits the surrounding text color when unset. |

## Component stylesheet and token inventory

Counts are distinct token names per component, not individual CSS occurrences. A shared stylesheet can contribute to multiple registrations. See `components[tag].tokens` for the full per-component names.

| Component | Stylesheet(s) | Distinct references | Component hooks referenced |
| --- | --- | ---: | ---: |
| `eui-auto-complete` | `src/components/autocomplete/autocomplete.scss` | 19 | 0 |
| `eui-badge` | `src/components/badge/badge.scss` | 44 | 11 |
| `eui-breadcrumb` | `src/components/breadcrumb/breadcrumb.scss` | 16 | 3 |
| `eui-button` | `src/components/button/button.scss` | 72 | 18 |
| `eui-calendar` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-calendar-header` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-calendar-navigator` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-card` | `src/components/card/card.scss` | 19 | 3 |
| `eui-checkbox` | `src/components/checkbox/checkbox.scss` | 21 | 4 |
| `eui-chips` | `src/components/chips/chips.scss` | 35 | 5 |
| `eui-color-picker` | `src/components/color-picker/color-picker.scss` | 36 | 4 |
| `eui-datepicker` | `src/components/datepicker/datepicker.scss` | 29 | 4 |
| `eui-day-view` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-decade-card` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-dialogue` | `src/components/dialogue/dialogue.scss` | 20 | 2 |
| `eui-dropdown` | `src/components/dropdown/dropdown.scss` | 19 | 0 |
| `eui-empty-state` | `src/components/empty-state/empty-state.scss` | 5 | 1 |
| `eui-feed` | `src/components/feed/feed.scss` | 15 | 2 |
| `eui-icon` | `src/components/icon/icon.scss` | 1 | 0 |
| `eui-input` | `src/components/input/input.scss` | 41 | 6 |
| `eui-knob` | `src/components/knob/knob.scss` | 14 | 3 |
| `eui-month-card` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-month-view` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-paginator` | `src/components/paginator/paginator.scss` | 23 | 4 |
| `eui-progressbar` | `src/components/progress-bar/progress-bar.scss` | 12 | 3 |
| `eui-radio` | `src/components/radio-group/radio.scss` | 21 | 3 |
| `eui-radio-group` | `src/components/radio-group/radio.scss` | 21 | 3 |
| `eui-side-nav` | `src/components/side-nav/side-nav.scss` | 33 | 5 |
| `eui-slider` | `src/components/slider/slider.scss` | 14 | 3 |
| `eui-snackbar` | `src/components/snackbar/snackbar.scss` | 37 | 9 |
| `eui-stat` | `src/components/stat/stat.scss` | 17 | 3 |
| `eui-stepper` | `src/components/stepper/stepper.scss` | 23 | 3 |
| `eui-tab` | `src/components/tab/tab.scss` | 29 | 7 |
| `eui-textarea` | `src/components/textarea/textarea.scss` | 42 | 6 |
| `eui-toggle` | `src/components/toggle/toggle.scss` | 23 | 2 |
| `eui-tree` | `src/components/tree/tree.scss` | 17 | 3 |
| `eui-week-view` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-year` | `src/components/calendars/calendars.scss` | 36 | 0 |
| `eui-year-card` | `src/components/calendars/calendars.scss` | 36 | 0 |
