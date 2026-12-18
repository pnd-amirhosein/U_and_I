# Component-level design tokens (v0.0.29)

EUI-4.04 layers component-specific CSS override hooks over the existing semantic roles. It adds 67 registered hooks and 190 literal usages in the same 11 pilot stylesheets as v0.0.28. All 173 semantic references and 91 generated primitive definitions are retained. The source of truth is `packages/core/tokens/component.json`: each entry specifies its owning component source directory and its fallback token. The `progress-bar` directory uses the public `eui-progressbar` tag spelling for its hooks.

## Cascade contract

```scss
.btn--primary {
    background-color: var(--eui-button-primary-color, var(--eui-action-primary, var(--color-primary-300)));
}
.btn {
    border-radius: var(--eui-button-radius, var(--radius-lg));
}
```

Precedence is component override, then semantic override (where applicable), then the original primitive. Radius hooks use a direct primitive fallback. The fallback stays at the consuming declaration; do not install unconditional root aliases which would resolve too early and mask descendant overrides. Each original dark-media fallback is retained. The hooks are not eagerly declared CSS variables, so reading an unset hook via `getComputedStyle().getPropertyValue()` may return an empty string. Supply valid CSS values for the target property; `var()` fallback is not a type validator.

```css
:root {
    --eui-track-fill: #0D9488; /* shared by Slider, Progressbar and Knob */
}
.analytics-panel {
    --eui-progressbar-fill: #F97316; /* only Progressbar consumers */
    --eui-progressbar-radius: 12px;
}
eui-button.special {
    --eui-button-primary-color: #6750A4;
    --eui-button-primary-hover: #514080;
    --eui-button-radius: 16px;
}
```

Or set an instance hook on a host:

```html
<eui-slider style="--eui-slider-fill: #A855F7"></eui-slider>
```

Component-specific means that the hook is consumed by its registered stylesheet, not that CSS inheritance stops at the element boundary. An override on an ancestor applies to all matching consumers beneath it, including nested instances of the same component. Existing native Button and Badge selectors remain supported and consume the same hooks; this is not CSS selector isolation. A descendant can use `--eui-button-primary-color: initial` to suppress an inherited override and resume the semantic/primitive fallback. Removing an inline override restores inheritance from its ancestors.

## Scope and compatibility

- 56 hooks layer over the existing semantic color roles, while 11 selected radius hooks layer directly over existing primitives. No primitive or semantic registry values change, and no new global declarations are generated.
- `--eui-button-primary-color` deliberately describes the variant's shared color (normal fill, outline/text foreground and relevant border/active declarations), not a universal background. Hover has its own hook. Success outline/text hover retains the original separate `--color-secondary-400` primitive and does not use `--eui-button-success-hover` in those modes. Hardcoded foregrounds remain untouched.
- Badge background hooks also drive the matching filled status border. Badge outline/outline-filled colors and circular radius remain on their previous declarations; `--eui-badge-text-radius` applies to text and text-icon modes.
- Slider and Progressbar each have one radius hook shared by track and fill. Knob's track, fill and value text remain separate; no geometry change is introduced. Tab uses one radius for its frame and items. Dialogue uses its radius for the outer frame and top header corners. Stat border includes separators; Side Nav distinguishes compact-container and item radii.
- All remaining legacy declarations and non-pilot components are unchanged. Detached overlays, runtime scheme selection, branding and general CSS scoping are future tasks. No new TSX props, events, methods or dependencies are introduced.

## Registry inventory

| Hook | Fallback |
|---|---|
| `--eui-badge-danger-background` | `--eui-status-danger-surface` |
| `--eui-badge-danger-text` | `--eui-status-danger-text` |
| `--eui-badge-pending-background` | `--eui-status-pending-surface` |
| `--eui-badge-pending-text` | `--eui-status-pending-text` |
| `--eui-badge-primary-background` | `--eui-status-primary-surface` |
| `--eui-badge-primary-text` | `--eui-status-primary-text` |
| `--eui-badge-success-background` | `--eui-status-success-surface` |
| `--eui-badge-success-text` | `--eui-status-success-text` |
| `--eui-badge-text-radius` | `--radius-lg` |
| `--eui-badge-warning-background` | `--eui-status-warning-surface` |
| `--eui-badge-warning-text` | `--eui-status-warning-text` |
| `--eui-breadcrumb-current-text` | `--eui-text-accent` |
| `--eui-breadcrumb-hover-background` | `--eui-surface-hover` |
| `--eui-breadcrumb-radius` | `--radius-md` |
| `--eui-button-active-text` | `--eui-action-active-text` |
| `--eui-button-danger-color` | `--eui-action-danger` |
| `--eui-button-danger-hover` | `--eui-action-danger-hover` |
| `--eui-button-disabled-background` | `--eui-surface-disabled` |
| `--eui-button-disabled-text` | `--eui-text-disabled` |
| `--eui-button-info-color` | `--eui-action-info` |
| `--eui-button-info-hover` | `--eui-action-info-hover` |
| `--eui-button-neutral-active` | `--eui-action-neutral-active` |
| `--eui-button-neutral-border` | `--eui-action-neutral-border` |
| `--eui-button-neutral-hover` | `--eui-action-neutral-hover` |
| `--eui-button-neutral-text` | `--eui-action-neutral-text` |
| `--eui-button-primary-color` | `--eui-action-primary` |
| `--eui-button-primary-hover` | `--eui-action-primary-hover` |
| `--eui-button-radius` | `--radius-lg` |
| `--eui-button-success-color` | `--eui-action-success` |
| `--eui-button-success-hover` | `--eui-action-success-hover` |
| `--eui-button-warning-color` | `--eui-action-warning` |
| `--eui-button-warning-hover` | `--eui-action-warning-hover` |
| `--eui-dialogue-border` | `--eui-border` |
| `--eui-dialogue-radius` | `--radius-lg` |
| `--eui-knob-fill` | `--eui-track-fill` |
| `--eui-knob-track` | `--eui-track` |
| `--eui-knob-value-text` | `--eui-text-accent` |
| `--eui-progressbar-fill` | `--eui-track-fill` |
| `--eui-progressbar-radius` | `--radius-lg` |
| `--eui-progressbar-track` | `--eui-track` |
| `--eui-side-nav-background` | `--eui-surface` |
| `--eui-side-nav-border` | `--eui-border-subtle` |
| `--eui-side-nav-compact-radius` | `--radius-5xl` |
| `--eui-side-nav-item-radius` | `--radius-lg` |
| `--eui-side-nav-text` | `--eui-text` |
| `--eui-slider-fill` | `--eui-track-fill` |
| `--eui-slider-radius` | `--radius-lg` |
| `--eui-slider-track` | `--eui-track` |
| `--eui-snackbar-danger-background` | `--eui-status-danger-surface` |
| `--eui-snackbar-danger-text` | `--eui-status-danger-text` |
| `--eui-snackbar-info-background` | `--eui-status-info-surface` |
| `--eui-snackbar-info-text` | `--eui-status-info-text` |
| `--eui-snackbar-radius` | `--radius-lg` |
| `--eui-snackbar-success-background` | `--eui-status-success-surface` |
| `--eui-snackbar-success-text` | `--eui-status-success-text` |
| `--eui-snackbar-warning-background` | `--eui-status-warning-surface` |
| `--eui-snackbar-warning-text` | `--eui-status-warning-text` |
| `--eui-stat-border` | `--eui-border` |
| `--eui-stat-radius` | `--radius-lg` |
| `--eui-stat-value-text` | `--eui-text-accent` |
| `--eui-tab-border` | `--eui-border` |
| `--eui-tab-disabled-selected-background` | `--eui-selection-disabled-surface` |
| `--eui-tab-disabled-text` | `--eui-text-disabled` |
| `--eui-tab-hover-background` | `--eui-surface-hover` |
| `--eui-tab-radius` | `--radius-lg` |
| `--eui-tab-selected-background` | `--eui-selection-surface` |
| `--eui-tab-selected-text` | `--eui-selection-text` |

The full light/dark primitive mapping for semantic fallbacks is in [SEMANTIC-TOKENS.md](SEMANTIC-TOKENS.md). Radius defaults are the same in both schemes: `--radius-md` is 4px, `--radius-lg` is 8px, and `--radius-5xl` is 24px.

## Tooling

`npm run audit:tokens` reports `componentDefinitions`, `componentReferences`, `componentMismatches` (incorrect chain or use outside owner directory), `componentMissingFallbacks` (unknown or component-level target), and `componentNameCollisions`. The existing `unregisteredSemanticReferences` field continues to report unknown `--eui-` hooks, including unregistered component hooks. Each inner semantic reference is independently checked by the existing scheme-specific PostCSS regression. The scanner is literal/static and cannot prove CSS cascade or detect every dynamically constructed reference. Metadata keeps `{ name, value? }`: component hooks report their complete light fallback expression, and nested semantic and primitive references remain separate entries. For example `--eui-progressbar-fill` has metadata value `var(--eui-track-fill, var(--color-secondary-300))`.

## Verification

All modified stylesheets recover their original bytes after removing only the newly added wrappers. The 67 registered hooks are used 190 times, and the total literal source references are 1,378. Missing required references, typography mismatches, component fallback mismatches, unknown fallback targets and name collisions are all zero in the static audit. The 91 primitives, 40 semantic roles, 23 unused primitives and 123 dark media blocks are retained. Six permanent tests cover registration, local fallback and owner integrity, role separation, scanner parsing, negative diagnostics and metadata dependency preservation. The existing semantic tests still cover actual scheme-specific fallbacks.

Run `npm run audit:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. Verify the eleven components in both schemes, variant hover/active/disabled states, radii, scoped customization and restoring overrides after rebuilding. No fresh component or framework compilation is implied by the source-level tests.

Local browser verification: 16 before/after configurations (light/dark × LTR/RTL × default/root primitive/scoped primitive/scoped semantic overrides), 60 measured elements each, with no differences in computed colors, borders, SVG stroke/fill, filters, radii or geometry. Another 26 semantic assertions and 34 component assertions verified override precedence, role independence, radius overrides, nested override/reset and restoration. Chromium DevTools forced hover and hover+active on 24 enabled native/class-based Button variants per scheme (96 comparisons), with four additional custom hover/disabled assertions. Fixtures use actual SCSS source with native CSS nesting and line comments stripped, representative markup, system fonts and disabled transitions; these are not freshly compiled Stencil components or physical pointer tests. The full project typecheck and normal build remain blocked locally by missing Node type definitions and the `tsx` runner. Focused metadata semantic typechecking uses a `fast-glob` declaration stub. Packaging checks use existing generated artifacts.

## Runtime application (v0.0.30)

Use the independent `@ilecy/ensemble-ui/theme` controller to apply and restore component hooks at runtime. Existing direct CSS usage and fallback precedence remain valid. See [RUNTIME-THEMES.md](RUNTIME-THEMES.md).

## Expanded adoption (EUI-5.05)

The original pilot inventory above remains historical. See [CSS token adoption](CSS-TOKEN-ADOPTION.md) and the canonical JSON registries for the current additive inventory of 52 semantic roles and 117 component hooks. Existing fallback mappings and primitive values are retained.
