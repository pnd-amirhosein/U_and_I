# Token adoption and CSS consistency (EUI-5.05 / v0.0.41)

This release expands the existing local-fallback design system. It does not introduce a new theme manager, change component markup, selector specificity, declaration ordering, or remove any token. All 91 original primitive values are retained. The two generated files are regenerated from canonical sources.

## Inventory

| Layer | v0.0.40 | v0.0.41 |
|---|---:|---:|
| Primitives | 91 | 94 |
| Semantic roles | 40 | 52 |
| Component hooks | 67 | 117 |
| Optional external Icon hook | 1 | 1 |
| Total runtime names | 199 | 264 |

After supported mixin expansion, 28 of the 29 component stylesheets use semantic or component hooks (previously 11). Icon already provides `--icon-color` with an inherited fallback, so no redundant color alias is added. Empty State remains color-inheriting; it exposes its outer layout gap. Shared declarations are counted once in the source audit, so `audit:css`'s direct stylesheet counts differ from effective coverage.

## New semantic roles

| Hook | Light fallback | Dark fallback | Meaning |
|---|---|---|---|
| `--eui-text-secondary` | `--color-neutral-800` | `--color-neutral-100` | Secondary/field text |
| `--eui-text-muted` | `--color-neutral-300` | `--color-neutral-500` | Muted description/tree text |
| `--eui-focus-border` | `--color-primary-300` | Same | Field focus and caret, checkbox focus |
| `--eui-field-invalid` | `--color-danger-300` | Same | Validation border and alert text |
| `--eui-field-valid` | `--color-success-300` | Same | Successful validation border and alert text |
| `--eui-selection-accent` | `--color-secondary-300` | Same | Selection/control accents and completed steps |
| `--eui-popup-border` | `--color-neutral-500` | Same | Suggestion menus and Datepicker border |
| `--eui-popup-hover-background` | `--color-secondary-300` | Same | Suggestion-row hover surface |
| `--eui-popup-hover-text` | `--color-neutral-50` | Same | Suggestion-row hover foreground |
| `--eui-surface-muted` | `--color-neutral-200` | `--color-neutral-600` | Feed marker surfaces |
| `--eui-surface-accent` | `--color-secondary-100` | `--color-secondary-400` | Card accent surface |
| `--eui-surface-hover-strong` | `--color-neutral-100` | `--color-neutral-700` | Existing stronger dark hover surface |

Existing roles are adopted only where the original declarations use the corresponding primitive fallback. Do not map colors merely because their default hex values happen to match. For example validation remains distinct from action colors, and Card's accent surface remains distinct from a selected-item surface.

## Component adoption

The source of truth for every component hook is `packages/core/tokens/component.json` (owner directory plus fallback). Examples:

| Area | Added or expanded hooks |
|---|---|
| Input / Textarea | Border, radius, text, focus, valid and invalid colors |
| Checkbox | Border, radius, selected and focus colors |
| Card | Accent background, text, radius |
| Chips | Counter background/text, chip background/text, radius |
| Color Picker / Datepicker | Popup background/text/radius and border |
| Feed | Marker and description colors |
| Paginator / Radio Group | Borders, radius and selected/hover colors as applicable |
| Stepper / Toggle | Progress/active colors, completed-step color, radius |
| Tree / Empty State | Text, muted text and radius; layout gap |
| Calendar | Semantic border and standard view surfaces; retain distinct month-card/header/event treatments |
| Autocomplete / Dropdown / Chips menus | Shared semantic surface, text, border and hover roles via the declaration mixins |

Input and Textarea retain their inherited light backgrounds. Their dark background uses the semantic surface role. Textarea retains its fixed neutral-500 default border in both schemes, while Input uses the light/dark border role. The Color Picker's functional gradients and selector paints, Calendar event colors, fixed geometry, and existing disabled-state relationships stay local. The existing `--eui-button-primary-hover` compatibility and brand behavior remain unchanged.

## Button size typography

Three size-only primitives preserve the existing explicit size variant defaults, including their dependence on the root font size:

| Variant | Name | Default | 125% |
|---|---|---:|---:|
| sm | `--font-buttonSm-fontSize` | 0.6rem | 0.75rem |
| md | `--font-buttonMd-fontSize` | 0.875rem | 1.09375rem |
| lg | `--font-buttonLg-fontSize` | 1.1rem | 1.375rem |

`createTypographyTheme({ scale })` now scales 15 sizes and retains each unit: existing pixel sizes are rounded to two decimal places, rem sizes to six decimal places. The 12 weight tokens are unchanged. The root font size and spacing/radius rem units are not changed. Explicit Button size variants use the new tokens; `--font-button-fontSize` still controls the base typography rule and other existing consumers. Both `.btn--*` and native `button[size]` styles use the new values. All 28 typography names are available in the playground; applying/resetting typography uses the existing prefix-based ownership rule.

## Usage

```ts
import { createThemeController, createTypographyTheme } from '@ilecy/ensemble-ui/theme';
const theme = createThemeController(document.documentElement);
theme.apply({
    ...createTypographyTheme({ scale: 1.25 }),
    '--eui-border': '#64748B',
    '--eui-input-border': '#6750A4',
    '--eui-input-radius': '16px',
    '--eui-popup-hover-background': '#6750A4',
    '--eui-popup-hover-text': '#FFFFFF',
});
```

Component hooks win over semantic roles, which win over primitive defaults. Remove the Input border override by applying a map without that key to resume the semantic border; remove both to resume the scheme-specific primitive. For a single Autocomplete/Dropdown popup, scope the shared roles on its trigger host or a containing section with the existing theme controller. The registered-name overlay bridge carries differences across detachment. Do not globally assign a default alias that would prevent scoped primitive fallback. The expanded showcase editor includes examples of all new semantic roles, the three Button sizes and twelve of the new component hooks (87 options total); it remains collapsed by default.

## Shared mixin verification

Shared declaration-only modules can now reference registered semantic roles. Their fallback mapping is checked in each actual inclusion context after the existing explicit mixin expansion, not guessed from the definition file. Unknown names, missing fallbacks, wrong light/dark fallback, unsupported include paths and component-specific hooks in shared modules are rejected. Component hooks remain owned by component stylesheets. Metadata continues expanding only actual supported mixin includes and emits the existing light fallback expression schema. The validator still does not evaluate arbitrary Sass or CSS grammars.

## Verification and limitations

Source recovery: removing only fallback wrappers from old and new versions and substituting the three original rem literals produced identical source for all 17 changed SCSS files (16 component files plus `_popup.scss`). Existing primitive values were compared exactly. The regression suite adds coverage for effective adoption, rem sizing, semantic/component distinctions, metadata dependencies and new scoped overlay tokens; existing tests are updated for the additive registry and expanded contexts. Chromium comparisons use representative DOM fixtures and temporary CSS expansion of actual SCSS sources, not a fresh Stencil or Dart Sass build. 24 configurations (OS light/dark, explicit light/dark/system, LTR/RTL, root 16/20px) pass 19,080 property comparisons and 624 size/override assertions. No general CSS compiler equivalence or accessibility claim is made. Full framework/Stencil builds and three existing Sass tests require the installed project dependencies. Larger typography and remaining layout problems are reviewed in EUI-5.06. No dependencies or font assets added.
