# Design token audit

EUI-4.01 | v0.0.26 | Baseline: maintainer-approved v0.0.25

The inventory below records the v0.0.26 audit baseline. See section 8 for the v0.0.27 corrections and current counts.

## Scope and reproduction

This is a source inventory, not a redesign. No token names, values, stylesheet declarations, component behavior or public API contracts change in this release. The inventory includes 32 handwritten SCSS files (excluding generated `tokens.scss`) and 39 component TSX files. Shared styles are counted once, not once per registered tag. Comments are excluded; counts are literal `var()` references, not computed styles. Generated outputs, SVG data and consumer overrides are not part of core usage counts. The four showcase sources were separately spot-scanned for literal references; none added an unresolved name.

Run `npm run audit:tokens` to print a read-only JSON report with definitions, occurrence counts, source locations for references outside the generated registry, unused candidates, duplicates, typography mismatches and per-file counts. For machine consumption, `node scripts/validation/audit-tokens.mjs` emits only JSON. No output files are modified. This lightweight scanner handles the current literal source patterns, not arbitrary Sass interpolation, escaped CSS identifiers, comments inside template expressions, dynamically assembled references, import graphs or cascade evaluation. It is not a failing validation gate; known findings are tracked for 4.02 and a stricter validator belongs in 4.09.

## 1. Current architecture

```text
packages/core/tokens/{colors,spacing,radii,shadows,typography,transitions}.ts
    -> generate-tokens.ts (compiled by tsc into dist-tokens/)
    -> packages/core/theme/tokens.scss (:root custom properties)
    -> packages/core/theme/global.scss (@use tokens, fonts, table)
    -> Stencil globalStyle -> dist/ensemble-ui/ensemble-ui.css
    -> public ./styles.css package export
```

`npm run tokens` compiles and runs the generator. `generate:assets` runs the same two steps before icon generation. The generator recursively flattens the six exported objects, preserves key casing and writes the root declarations. `defaultTheme.ts` groups the same objects and `createTheme.ts` merges overrides one level deep, but neither is consumed by the build or component runtime. `colors.css.ts` is a separate unused color-only serializer. None of these three helpers is exposed as a package entry. A JavaScript object returned by `createTheme()` therefore does not apply a CSS theme.

The actual generator was compiled with available TypeScript 5.8.3 and executed in a temporary directory with a pass-through stub for its unavailable Chalk logging dependency. The generated stylesheet was byte-for-byte identical to the checked-in stylesheet. All 91 names and textual values also matched the existing distributed CSS; those artifacts were not freshly built.

## 2. Inventory summary

| Family | Defined | Referenced | No core reference | Source |
|---|---:|---:|---:|---|
| color | 40 | 32 | 8 | `colors.ts` |
| space | 11 | 9 | 2 | `spacing.ts` |
| radius | 9 | 5 | 4 | `radii.ts` |
| shadow | 3 | 1 | 2 | `shadows.ts` |
| font | 25 | 19 | 6 | `typography.ts` |
| transition | 3 | 2 | 1 | `transitions.ts` |
| **Total** | **91** | **68** | **23** | |

- 1,013 literal references: 1,011 in SCSS and two in Side Nav TSX.
- 69 unique referenced names; all 68 generated-token names resolve. Zero duplicate generated declarations.
- One intentional external hook: `--icon-color` at `src/components/icon/icon.scss:7`, with `inherit` fallback. It is not a missing required token. The metadata extractor currently reports unresolved values for such hooks because it only reads the generated registry.
- 23 generated names have no detected core use; retain them as existing public CSS customization surface. Do not assume absence of source use means absence of consumer use.
- 123 dark-mode media-query blocks across 29 stylesheets; the shared Calendar stylesheet has 44 of them.

## 3. Findings and migration priorities

| ID | Finding | Recommendation / owner |
|---|---|---|
| T01 | Calendar uses font-size tokens as `font-family` in 12 declarations (locations below). A valid token name can still produce an invalid CSS value for its target property. | 4.02: change to `font-size` only after checking the affected week/month/calendar layouts, both calendar systems and responsive behavior. |
| T02 | No missing generated names in current core source. `--icon-color` is deliberately optional. | 4.02: preserve the hook; distinguish optional external references from missing required ones in tooling. |
| T03 | 23 names lack core references, but `styles.css` exposes them to applications. | 4.02: keep them, classify as available/reserved, avoid deletion. |
| T04 | `success` and `secondary` share the same source palette, as do `info` and `primary`. The generated CSS expands them into independent literal declarations, so overriding primary does not automatically update info at runtime. | 4.03/4.07: define semantic roles and explicit alias policy, retaining existing names and current default palette. |
| T05 | Components choose raw palette shades directly and contain 123 OS-dark media blocks; there is no application-selected theme selector. | 4.03–4.06: introduce semantic foreground, surface, border, action and state roles; move theme selection to a shared policy, preserve default system behavior. |
| T06 | Six detached popup paths (Dropdown, Autocomplete, Chips twice, Datepicker, Color Picker) mount under `document.body`. An ancestor-scoped token override will not automatically follow these overlays. | 4.04–4.06: define overlay theme inheritance before promising scoped themes; test mount, close, switch and multiple theme contexts. |
| T07 | Typography uses case-sensitive names (`--font-h4-fontSize`, `--font-smallButton-fontWeight`); sizes are px, spacing mostly rem. `--space-sm` = 0.256rem and `--space-md` = 0.381rem (4.096 and 6.096px at 16px), not exactly their comments' 4 and 6px. | 4.08: review scale, preserve existing values until an explicit visual migration; new names should be consistently lowercase kebab-case with compatibility aliases where appropriate. |
| T08 | Button has hardcoded size typography (0.6rem, 0.875rem, 1.1rem), white text and transparent border. Primary hover uses secondary green; do not silently reinterpret existing colors as a bug. | 4.03–4.04: separate component decisions from primitives, preserve current appearance by default. |
| T09 | Color Picker includes fixed hue/white/black gradients and pixel geometry; not all literals should be design tokens. | 4.04: tokenize theme-dependent chrome, retain functional color math and necessary geometry. |
| T10 | `createTheme()` merges only one level per family; `Partial<typeof defaultTheme>` is shallow and does not accept arbitrary deep partial palette groups. It neither serializes nor applies CSS. `colors.css.ts` duplicates generation logic. | 4.05/4.07/4.09: decide supported theme shape and consolidate serializers, avoid promising runtime behavior today. |
| T11 | Metadata extracts literal references from SCSS under each component's source directory only, not TSX, imported styles or global CSS. Calendar body components reference `../calendars.scss`, outside their directory. The schema has only name and optional value, not scope, role or alias information. | 4.09/10: follow actual style associations, classify unresolved optional hooks and expose typed metadata with reviewed schema changes. |
| T12 | `fonts.scss` globally loads Hubot Sans and Yekan Bakh with Unicode ranges. The Yekan Bakh header identifies proprietary licensing and an unfilled project license placeholder. The private mono stack is not generated because no typography entry uses it. | 4.08: make font configuration explicit; verify redistribution rights with maintainer before public release (Phase 12). Do not remove or redistribute font assets in this audit. |
| T13 | Global body font, native input autofill overrides and global table styling share the theme entry. | 4.03/5: preserve existing behavior and review CSS boundaries separately; audit is not a scoping rewrite. |

### Calendar typography locations (baseline line numbers)

All locations refer to `src/components/calendars/calendars.scss`.

| Line | Token currently passed to font-family |
|---:|---|
| 421 | `--font-caption-fontSize` |
| 429 | `--font-smallButton-fontSize` |
| 507 | `--font-h4-fontSize` |
| 512 | `--font-caption-fontSize` |
| 565 | `--font-caption-fontSize` |
| 631 | `--font-caption-fontSize` |
| 730 | `--font-smallButton-fontSize` |
| 819 | `--font-h4-fontSize` |
| 824 | `--font-caption-fontSize` |
| 877 | `--font-caption-fontSize` |
| 943 | `--font-caption-fontSize` |
| 1042 | `--font-smallButton-fontSize` |

## 4. Phase 4 design direction (proposal, not implemented)

Preserve current primitive names and values. Add semantic roles for visual intent above them, followed by component-level customization hooks only where useful. For example `--color-primary-300` -> proposed `--eui-action-primary` -> proposed `--eui-button-background`. A single scheme policy should resolve light, dark and system preferences, with explicit application selection winning over system preference. Brand overrides should not accidentally recolor neutral surfaces or functional hue gradients. Scope and precedence for detached overlays, global styles and nested themes require implementation-time validation. Preserve the four framework integrations and the v0.0.25 API gate; changes to protected contracts require review. No new dependency is necessary for this audit.

### Remaining tasks

| Task | Deliverable |
|---|---|
| 4.02 | Fix verified token misuse, classify unused/optional names and verify visual impact. |
| 4.03 | Define additive semantic tokens and light/dark mappings preserving defaults. |
| 4.04 | Define component hooks for meaningful customization and overlay chrome. |
| 4.05 | Implement explicit runtime application of the theme. |
| 4.06 | Support light, dark and system policies with precedence and lifecycle tests. |
| 4.07 | Document and implement brand overrides and alias behavior. |
| 4.08 | Configure typography and font loading; review units and licensing. |
| 4.09 | Consolidate generation, validate token references and expose useful metadata. |

## 5. Full generated token inventory

Counts refer to the core static scan. Values are preserved exactly as generated. A zero count is not a deletion recommendation.

| Token | Generated value | Uses |
|---|---|---:|
| `--color-primary-100` | `#CCE0FF` | 8 |
| `--color-primary-200` | `#4D94FF` | 1 |
| `--color-primary-300` | `#0066FF` | 46 |
| `--color-primary-400` | `#003D99` | 6 |
| `--color-secondary-50` | `#CFECD4` | 2 |
| `--color-secondary-100` | `#BFE5C6` | 6 |
| `--color-secondary-200` | `#8FD29C` | 0 |
| `--color-secondary-300` | `#5FBE71` | 38 |
| `--color-secondary-400` | `#397244` | 13 |
| `--color-secondary-500` | `#1C3922` | 2 |
| `--color-neutral-50` | `#FFFFFF` | 29 |
| `--color-neutral-75` | `#FCFCFC` | 0 |
| `--color-neutral-100` | `#F5F5F5` | 38 |
| `--color-neutral-150` | `#E0E0E0` | 0 |
| `--color-neutral-200` | `#CCCCCC` | 49 |
| `--color-neutral-300` | `#999999` | 23 |
| `--color-neutral-400` | `#666666` | 7 |
| `--color-neutral-500` | `#444444` | 62 |
| `--color-neutral-600` | `#2C2C2C` | 20 |
| `--color-neutral-700` | `#262626` | 16 |
| `--color-neutral-800` | `#1F1F1F` | 27 |
| `--color-neutral-900` | `#1E1E1E` | 27 |
| `--color-danger-100` | `#FEDBDB` | 5 |
| `--color-danger-200` | `#FF7777` | 0 |
| `--color-danger-300` | `#FF4444` | 9 |
| `--color-danger-400` | `#CC3333` | 10 |
| `--color-warning-100` | `#FFF3CC` | 5 |
| `--color-warning-200` | `#FFD966` | 0 |
| `--color-warning-300` | `#FFBB33` | 5 |
| `--color-warning-400` | `#CC9900` | 10 |
| `--color-success-50` | `#CFECD4` | 0 |
| `--color-success-100` | `#BFE5C6` | 5 |
| `--color-success-200` | `#8FD29C` | 6 |
| `--color-success-300` | `#5FBE71` | 18 |
| `--color-success-400` | `#397244` | 26 |
| `--color-success-500` | `#1C3922` | 0 |
| `--color-info-100` | `#CCE0FF` | 2 |
| `--color-info-200` | `#4D94FF` | 0 |
| `--color-info-300` | `#0066FF` | 11 |
| `--color-info-400` | `#003D99` | 7 |
| `--space-none` | `0` | 0 |
| `--space-xs` | `0.125rem` | 10 |
| `--space-sm` | `0.256rem` | 41 |
| `--space-md` | `0.381rem` | 23 |
| `--space-lg` | `0.5rem` | 72 |
| `--space-xl` | `0.75rem` | 32 |
| `--space-2xl` | `1rem` | 33 |
| `--space-3xl` | `1.5rem` | 42 |
| `--space-4xl` | `2rem` | 3 |
| `--space-5xl` | `2.5rem` | 2 |
| `--space-full` | `9999px` | 0 |
| `--radius-none` | `0px` | 0 |
| `--radius-sm` | `2px` | 1 |
| `--radius-md` | `4px` | 27 |
| `--radius-lg` | `8px` | 61 |
| `--radius-2xl` | `12px` | 0 |
| `--radius-3xl` | `16px` | 0 |
| `--radius-4xl` | `20px` | 0 |
| `--radius-5xl` | `24px` | 1 |
| `--radius-full` | `9999px` | 7 |
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | 0 |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | 0 |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.15)` | 1 |
| `--font-all-fontFamily` | `"Hubot Sans", "Yekan Bakh", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` | 1 |
| `--font-h1-fontSize` | `48px` | 0 |
| `--font-h1-fontWeight` | `700` | 0 |
| `--font-h2-fontSize` | `36px` | 1 |
| `--font-h2-fontWeight` | `600` | 1 |
| `--font-h3-fontSize` | `24px` | 3 |
| `--font-h3-fontWeight` | `600` | 3 |
| `--font-h4-fontSize` | `20px` | 4 |
| `--font-h4-fontWeight` | `600` | 4 |
| `--font-h5-fontSize` | `16px` | 2 |
| `--font-h5-fontWeight` | `500` | 2 |
| `--font-h6-fontSize` | `14px` | 0 |
| `--font-h6-fontWeight` | `500` | 0 |
| `--font-paragraph-fontSize` | `14px` | 7 |
| `--font-paragraph-fontWeight` | `400` | 7 |
| `--font-form-fontSize` | `16px` | 13 |
| `--font-form-fontWeight` | `400` | 13 |
| `--font-caption-fontSize` | `12px` | 16 |
| `--font-caption-fontWeight` | `400` | 16 |
| `--font-button-fontSize` | `14px` | 2 |
| `--font-button-fontWeight` | `600` | 2 |
| `--font-smallButton-fontSize` | `12px` | 4 |
| `--font-smallButton-fontWeight` | `300` | 4 |
| `--font-nav-fontSize` | `14px` | 0 |
| `--font-nav-fontWeight` | `500` | 0 |
| `--transition-fast` | `0.15s ease-in-out` | 10 |
| `--transition-normal` | `0.3s ease-in-out` | 2 |
| `--transition-slow` | `0.5s ease-in-out` | 0 |

## 6. Stylesheet inventory

Shared Calendar and Radio stylesheets are counted once. The generated root file is excluded. `font-family` mismatches are included in reference totals.

| File | References | Unique names | Dark queries |
|---|---:|---:|---:|
| `src/components/autocomplete/autocomplete.scss` | 15 | 11 | 1 |
| `src/components/badge/badge.scss` | 47 | 19 | 1 |
| `src/components/breadcrumb/breadcrumb.scss` | 7 | 6 | 1 |
| `src/components/button/button.scss` | 103 | 27 | 2 |
| `src/components/calendars/calendars.scss` | 265 | 32 | 44 |
| `src/components/card/card.scss` | 25 | 14 | 1 |
| `src/components/checkbox/checkbox.scss` | 20 | 14 | 4 |
| `src/components/chips/chips.scss` | 40 | 16 | 5 |
| `src/components/color-picker/color-picker.scss` | 35 | 19 | 2 |
| `src/components/datepicker/datepicker.scss` | 29 | 15 | 3 |
| `src/components/dialogue/dialogue.scss` | 21 | 17 | 1 |
| `src/components/dropdown/dropdown.scss` | 18 | 11 | 2 |
| `src/components/empty-state/empty-state.scss` | 4 | 4 | 0 |
| `src/components/feed/feed.scss` | 33 | 11 | 7 |
| `src/components/icon/icon.scss` | 1 | 1 | 0 |
| `src/components/input/input.scss` | 42 | 24 | 1 |
| `src/components/knob/knob.scss` | 8 | 7 | 1 |
| `src/components/paginator/paginator.scss` | 38 | 11 | 6 |
| `src/components/progress-bar/progress-bar.scss` | 11 | 7 | 1 |
| `src/components/radio-group/radio.scss` | 22 | 10 | 2 |
| `src/components/side-nav/side-nav.scss` | 25 | 13 | 2 |
| `src/components/side-nav/side-nav.tsx` | 2 | 1 | 0 |
| `src/components/slider/slider.scss` | 11 | 7 | 1 |
| `src/components/snackbar/snackbar.scss` | 26 | 17 | 4 |
| `src/components/stat/stat.scss` | 17 | 11 | 3 |
| `src/components/stepper/stepper.scss` | 32 | 13 | 1 |
| `src/components/tab/tab.scss` | 18 | 10 | 6 |
| `src/components/textarea/textarea.scss` | 33 | 24 | 1 |
| `src/components/toggle/toggle.scss` | 25 | 14 | 7 |
| `src/components/tree/tree.scss` | 17 | 11 | 4 |
| `packages/core/theme/fonts.scss` | 0 | 0 | 0 |
| `packages/core/theme/global.scss` | 4 | 4 | 1 |
| `packages/core/theme/table.scss` | 19 | 7 | 8 |

## 7. Acceptance and limitations

The design token audit is complete for the specified literal source scope. The audit command is read-only and its five regression tests cover name casing, fallbacks, comments, inline references, mismatched typography, duplicates and unused classification. It does not assert that all CSS values are valid or that all tokens are applied in every rendered state. No browser-based visual regression or fresh Sass/Stencil build was performed for this documentation/tooling release. Subsequent changes should verify default light/dark parity, RTL/LTR, responsive layouts, overlay scopes and framework consumers. Full native and framework form/accessibility work remains in Phase 6.


## 8. Token reference corrections (v0.0.27)

EUI-4.02 resolves findings T01–T03 without removing or renaming tokens. The original inventory and line numbers above are retained as historical evidence.

| Metric | v0.0.26 | v0.0.27 |
|---|---:|---:|
| Generated names | 91 | 91 |
| Referenced generated names | 68 | 68 |
| Literal references | 1,013 | 1,015 |
| Names without core references | 23 | 23 |
| Duplicate generated names | 0 | 0 |
| Missing required references (static scan) | 0 | 0 |
| Fallback-backed external references | 1 | 1 |
| Calendar font-size/font-family mismatches | 12 | 0 |

All generated declarations and token source files are byte-for-byte unchanged. The 23 names without core references remain supported customization tokens, not deprecated or removable dead code. Their values and spelling are unchanged. `--icon-color` remains an external hook with `inherit` fallback; do not add a generated value that overrides inheritance by default.

### Calendar typography and geometry

Correct all twelve `font-family: var(--font-…-fontSize)` declarations to `font-size`. This applies to month event labels, week/day headings, date badges, hour labels and event labels. The default h4 size is 20px, caption and smallButton sizes are 12px. The actual font family now inherits normally, and existing weight declarations are unchanged. Day-view heading rules are corrected even where the current JSX does not render them.

Day/week hour labels previously inherited the form size (16px), making `calc(1.5em * 3)` 72px. Changing the label alone would reduce the row to 54px. Use `calc(var(--font-form-fontSize) * 4.5)` for both hour-slot declarations, preserving 72px by default and 81px at an 18px form token. This intentionally bases schedule geometry on the form token rather than arbitrary inherited inline font-size overrides. The existing runtime measures the hour slot for event positions; no event-positioning logic is changed. Dynamic size changes after initialization are outside this correction.

### Reporting and metadata

The read-only audit retains `outsideGenerated` and adds `locallyDefinedReferences` (a declaration appears elsewhere in scanned source), `optionalExternal` (no scanned declaration, explicit fallback syntax), and `missingRequired` (no scanned declaration and no explicit fallback). These are per-reference static classifications, not a CSS parser or cascade resolver. A fallback can itself contain unresolved references; nested references are scanned individually, even if a particular fallback might not be evaluated. The presence of a local declaration does not prove it is in scope at runtime.

Metadata now shares the literal reference scanner and excludes comments. A component/token usage outside the generated registry is reported as fallback-backed only if every discovered occurrence has a fallback. The manifest continues to contain the existing `{ name, value? }` entries; unresolved hooks are not assigned fake values or removed. Metadata still scans the component source directory's SCSS files; following actual stylesheet associations, local scope resolution and schema expansion remain future tooling work (T11).

### Verification and boundaries

Five new permanent regression cases cover classification, zero known core mismatches or missing names, retaining the previously unused names, independent hour sizing, and metadata diagnostics with fixture I/O. Isolated Chromium measurements used the actual before/after Calendar stylesheet (native CSS nesting with SCSS line comments stripped), generated token declarations and representative month/week/day markup with system font fallback. Across 24 combinations (light/dark, LTR/RTL, 768/1024/1440px viewport widths, 16/18px form token), computed caption and event sizes are 12px, week headings 20px, hour heights remain unchanged, and no horizontal overflow or week-header misalignment was observed. This is not a fresh Sass/Stencil build or full calendar behavior test. Check actual Calendar views, long/localized labels, event packs and Datepicker in the showcases after rebuilding.

## 9. Semantic role introduction (v0.0.28)

See [SEMANTIC-TOKENS.md](../SEMANTIC-TOKENS.md) for the 40-role registry, 11 pilot stylesheets, usage rules and migration boundaries. All 91 generated primitive definitions and 68 referenced primitive names remain intact; all 23 previously unused names are retained. The source now has 1,188 literal references (173 new semantic references), with 123 dark queries unchanged. The static report distinguishes registered semantic hooks from external hooks and checks their primitive defaults. No unconditional root alias is introduced, preserving scoped legacy primitive overrides.

## 10. Component token introduction (v0.0.29)

See [COMPONENT-TOKENS.md](../COMPONENT-TOKENS.md) for all 67 new hooks, ownership, usage and fallback contracts. The same 11 pilot stylesheets now contain 190 component references, retaining their 173 semantic references, all 91 original primitives, 68 referenced primitive names and 23 unused primitives. Total literal references: 1,378. The 123 dark media blocks and all original selector and declaration defaults remain unchanged. The audit separately reports component definitions, usages, owner/fallback mismatches, unknown targets and collisions.

## 11. Runtime theme switching (v0.0.30)

See [RUNTIME-THEMES.md](../RUNTIME-THEMES.md). The new independent ESM entry supports switching scoped override maps and restoring prior inline declarations. All six body-mounted popup paths now bridge registered token inheritance differences using the shared positioning lifetime. The runtime token name inventory contains 198 design tokens/hooks and `--icon-color`. Original primitives, semantic/component registries, 1,378 literal source references and 123 dark media blocks are unchanged; explicit scheme selection remains 4.06.

### EUI-4.06 · v0.0.31 color schemes

All 123 existing dark branches across 29 stylesheets are migrated to the shared `packages/core/theme/color-scheme.scss` policy. `audit:tokens` reports these through `files[].schemeBlocks`; three raw OS-dark media templates remain in that shared mixin module (nested, top-level and shadow). All 1,378 literal token references and original registry entries are unchanged. See [COLOR-SCHEMES.md](../COLOR-SCHEMES.md) for mode ownership, scheme gates, overlay media listeners and showcase integration.

### EUI-4.09 follow-up (v0.0.35)

The strict `verify:tokens` gate is now separate from this historical read-only audit. The unified generator verifies the original primitive CSS and runtime names/defaults from freshly compiled canonical sources, including registry collisions, invalid reference chains and actual scheme-specific fallbacks. All 91 primitives (including 23 unused), 40 semantic roles and 67 component hooks remain unchanged. Metadata uses shared fallback definitions and declared stylesheet associations plus literal TSX references. Full nested-component discovery, recursive Sass import graphs and schema expansion remain Phase 10 work. See `TOKEN-GENERATION.md`.
