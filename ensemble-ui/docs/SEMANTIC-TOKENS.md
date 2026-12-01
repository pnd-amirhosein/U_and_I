# Semantic design tokens (EUI-4.03, v0.0.28)

## Purpose and scope

A primitive token describes a raw palette shade, such as `--color-primary-300`. A semantic token describes its purpose, such as `--eui-action-primary`. Components that share a visual responsibility may share a semantic role without binding unrelated purposes to one another. Component-level overrides will be designed in EUI-4.04. This release intentionally does not implement a runtime theme API, system/light/dark selection, brand generation, or detached overlay theme propagation.

The canonical role registry is `packages/core/tokens/semantic.json`. Each entry has a light and dark primitive reference. All 91 original generated definitions and their exact values are unchanged. The new roles are supported CSS override hooks, not an additional set of eagerly computed global declarations. There are 40 roles and 173 usages across 11 pilot stylesheets.

## Consumption and cascade contract

```scss
.btn--primary {
    background-color: var(--eui-action-primary, var(--color-primary-300));
}

.snv {
    background-color: var(--eui-surface, var(--color-neutral-50));
    @media (prefers-color-scheme: dark) {
        background-color: var(--eui-surface, var(--color-neutral-900));
    }
}
```

A semantic override wins when set on the element or an ancestor. Otherwise, the original primitive is resolved on the consuming element. Existing root, scoped, and element-level primitive overrides remain available. The same role may be overridden globally or within a subtree. A semantic override is a CSS value, not a component property, and applies in both OS schemes unless the consumer supplies a scheme-specific override. Supply a valid color value; invalid values are not automatically repaired by `var()`.

```css
:root {
    --eui-action-primary: #6750A4;
}
.project-panel {
    --eui-track-fill: #0D9488;
}
.project-panel eui-button.special {
    --eui-action-primary: #A855F7;
}
```

Do **not** declare all semantic variables unconditionally at the root as `--eui-action-primary: var(--color-primary-300)`. CSS resolves inherited custom-property aliases at the element where they are declared. A root alias can therefore mask a descendant override of the legacy primitive. The local nested fallback preserves that compatibility. In v0.0.28, a semantic hook may have an empty `getComputedStyle(...).getPropertyValue()` result until overridden; the consuming CSS property still has the correct default. Consumers using a role in their own CSS must supply the documented primitive fallback when a semantic override is not guaranteed. The registry records the defaults for both schemes; the current media queries remain the mechanism for selecting the default scheme. A future explicit theme scope may supply resolved semantic overrides deliberately, with a documented precedence and overlay inheritance policy.

Do not change the default shades during migration. In particular Info and Success still read their independent `--color-info-*` and `--color-success-*` primitive aliases, even though their original literals match Primary and Secondary. Primary action hover retains its existing secondary green. Button success outline/text hover continues to read the legacy `--color-secondary-400` rather than collapsing it into `--color-success-400`. Some declarations (e.g. Badge outline-filled, Dialogue header fills, Side Nav hover, hardcoded Button foregrounds) deliberately remain on their legacy values; a color shared numerically does not imply a shared semantic purpose.

## Role inventory

| Semantic hook | Light primitive | Dark primitive |
|---|---|---|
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
| `--eui-selection-disabled-surface` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-selection-surface` | `--color-secondary-100` | `--color-secondary-400` |
| `--eui-selection-text` | `--color-secondary-400` | `--color-secondary-100` |
| `--eui-status-danger-surface` | `--color-danger-100` | `--color-danger-400` |
| `--eui-status-danger-text` | `--color-danger-400` | `--color-danger-100` |
| `--eui-status-info-surface` | `--color-info-100` | `--color-info-400` |
| `--eui-status-info-text` | `--color-info-400` | `--color-info-100` |
| `--eui-status-pending-surface` | `--color-neutral-200` | `--color-neutral-400` |
| `--eui-status-pending-text` | `--color-neutral-400` | `--color-neutral-200` |
| `--eui-status-primary-surface` | `--color-primary-100` | `--color-primary-400` |
| `--eui-status-primary-text` | `--color-primary-400` | `--color-primary-100` |
| `--eui-status-success-surface` | `--color-success-100` | `--color-success-400` |
| `--eui-status-success-text` | `--color-success-400` | `--color-success-100` |
| `--eui-status-warning-surface` | `--color-warning-100` | `--color-warning-400` |
| `--eui-status-warning-text` | `--color-warning-400` | `--color-warning-100` |
| `--eui-surface` | `--color-neutral-50` | `--color-neutral-900` |
| `--eui-surface-disabled` | `--color-neutral-200` | `--color-neutral-800` |
| `--eui-surface-hover` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-text` | `--color-neutral-900` | `--color-neutral-50` |
| `--eui-text-accent` | `--color-secondary-300` | `--color-secondary-300` |
| `--eui-text-disabled` | `--color-neutral-300` | `--color-neutral-500` |
| `--eui-track` | `--color-neutral-100` | `--color-neutral-600` |
| `--eui-track-fill` | `--color-secondary-300` | `--color-secondary-300` |

## Pilot components

| Component | Migrated roles |
|---|---|
| Button | Action colors, hover/active colors, neutral actions and disabled appearance |
| Badge | Filled status surfaces and text, pending state |
| Snackbar | Status surfaces and text |
| Breadcrumb | Current item accent and hover surface |
| Dialogue | Outer border |
| Stat | Outer/divider borders and data accent |
| Tab | Border, hover, selected and disabled states |
| Slider / Progressbar / Knob | Track and fill, Knob value accent |
| Side Nav | Surface, text and borders |

The other stylesheets are intentionally unchanged; semantic adoption is not complete. Existing 123 OS dark media-query blocks remain in place. In 4.04 component-level hooks should layer over these role hooks, using the existing primitive fallback when needed. In 4.05–4.06 explicit runtime theme selection and its interaction with existing scheme queries will need to be designed and tested. Body-mounted popups still require a scoped theme inheritance solution. Typography, spacing, radii, shadow and transition primitives remain unchanged.

## Tooling and regression coverage

`npm run audit:tokens` retains the generated primitive definitions and counts; semantic definitions and references are reported separately. `outsideGenerated` continues to mean literally absent from the generated primitive stylesheet, so includes semantic references. Registered roles are not classified as optional external hooks; `--icon-color` remains an optional external hook. `semanticMismatches` flags absent or unexpected nested primitive fallbacks, `semanticMissingPrimitives` flags unknown mapped primitives, and `unregisteredSemanticReferences` reports unregistered `--eui-` references without local declarations. This is static reporting, not a CSS cascade parser. The permanent PostCSS-based pilot test verifies the scheme-specific fallback in each declaration (SCSS line comments removed for the pilot's native-compatible nested CSS). Keep the registry and consuming declarations synchronized; updates to established defaults require review. The metadata manifest retains its existing `{ name, value? }` shape. A role's `value` is its documented light fallback expression (e.g. `var(--color-primary-300)`), not a globally computed CSS value. Primitive dependencies remain separate entries; scheme mappings are in this registry/documentation. Full metadata schema evolution is later roadmap work.

This is an additive styling change with no TSX or public component API edits. The before/after source comparison removes the semantic fallback wrappers and recovers every original stylesheet byte-for-byte. This proves declaration-level preservation, not complete visual equivalence in every browser or custom theme. Rebuild the library and check the pilot components in both schemes, including variants, hover/active/disabled states and legacy scoped color overrides. Run `npm run audit:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`.

Local verification: 12 isolated Chromium before/after configurations (light/dark × LTR/RTL × default/root/scoped primitive overrides) matched computed colors, borders, SVG stroke/fill, filters and geometry for 60 measured elements per configuration. An additional 26 assertions verified semantic overrides, nested precedence, shared roles and independent primitive/Info values across both schemes. Fixtures used the original and updated stylesheets with native CSS nesting and line comments stripped, representative DOM markup, disabled transitions and a system font; this was not a Sass/Stencil runtime build. A separate longer hover/active pointer sweep timed out and is not counted.

## 4.04 follow-up (v0.0.29)

The eleven pilot stylesheets now layer registered component hooks over their original semantic expressions, or directly over selected radius primitives. The original 40-role registry is unchanged. See [COMPONENT-TOKENS.md](COMPONENT-TOKENS.md) for the complete component registry and precedence. All original semantic-only overrides remain valid when no component override is supplied.

## Expanded adoption (EUI-5.05)

The original pilot inventory above remains historical. See [CSS token adoption](CSS-TOKEN-ADOPTION.md) and the canonical JSON registries for the current additive inventory of 52 semantic roles and 117 component hooks. Existing fallback mappings and primitive values are retained.
