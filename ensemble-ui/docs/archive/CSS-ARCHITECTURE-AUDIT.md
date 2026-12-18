# CSS architecture audit

EUI-5.01 · v0.0.36 · Baseline: approved v0.0.35

## Purpose and scope

This is a read-only source audit and migration plan, not a styling rewrite. It covers `src/components/**/*.scss`, `packages/core/theme/**/*.scss` and literal Stencil stylesheet associations in component TSX. Generated token CSS is inventoried separately. Generated bundles, font binaries, framework showcase styles, runtime-generated styles and recursive Sass import expansion are outside the measured population. Existing TSX/overlay code and token documentation were inspected for compatibility context. No public API, stylesheet, generated token or runtime changes are included.

Reproduce the inventory from the package root:

```sh
npm run audit:css -- --summary
node scripts/validation/audit-css.mjs > css-audit.json
npm run verify:tokens
npm run verify:api
```

The full JSON report includes source file and line locations, owners, root selector branches, nested rule paths, declaration candidates and repeated groups. The report uses the existing PostCSS and TypeScript dependencies; no new parser dependency is needed. It strips comments with the existing token scanner, normalizes CRLF, and parses the current SCSS source subset without executing Sass. It is not a general Sass parser, compiled-selector inventory, exact specificity calculator, cascade evaluator or strict build gate. Syntax errors are surfaced rather than silently skipping files. Findings require review; zero findings would not prove isolation.

## 1. Inventory and measurement definitions

| Metric | Baseline |
|---|---:|
| Core SCSS files | 34 |
| Handwritten SCSS files (excluding generated tokens) | 33 |
| Component stylesheets | 29 |
| Registered component tags | 39 |
| Light DOM tags | 38 |
| Shadow DOM tags | 1 |
| Stencil scoped tags | 0 |
| Source style-rule nodes | 685 |
| Non-custom-property declaration nodes | 1974 |
| Maximum selector nesting depth | 7 |
| Rules with at least four selector ancestors including self | 215 |
| Important declarations | 50 |
| Physical horizontal property declarations | 53 |
| Layout-related declarations | 231 |
| Declarations with literal color candidates | 23 |
| Declarations with literal dimension candidates | 183 |
| Declarations containing CSS var references | 954 |
| Declarations containing semantic references | 173 |
| Declarations containing component references | 189 |
| Stylesheets consuming semantic tokens | 11 |
| Stylesheets consuming component tokens | 11 |

All 39 tags resolve to existing declared styles, with no unowned component SCSS files. `calendars.scss` is shared by ten tags and `radio.scss` by two. Checkbox is the sole shadow component. There are 29 component sheets plus five theme sheets (global, table, fonts, scheme mixins, generated tokens).

Counting: source rule nodes exclude keyframe frames, and depth counts selector nodes only (not `@include`/`@media`). Declarations exclude Sass variables, custom property definitions and keyframe declarations; `@font-face` descriptors are included. Shared sheets count once. Root counts split comma lists outside nested brackets, functions and strings. Repeated-root counts are exact text matches across distinct unencapsulated component files, not a proof of equal matching sets. Literal candidates are lexical hex/rgb/hsl colors and dimensions in px/em/rem/vw/vh/vmin/vmax/ch; quoted text and URL payloads are ignored. Named colors, interpolation, dynamic values, shorthand directionality, logical/physical mixed rules, JS styles and actual computed values need additional review. Declaration categories overlap. A token declaration may include several layers/references; 189 component declarations correspond to the 190 reference occurrences in the earlier token audit.

### Per-file inventory

Depth is a complexity signal, not a specificity score. Important, physical and literal counts are declaration counts. Semantic/component columns count declarations consuming those registries.

| Source | Rules | Decls | Depth | Important | Physical | Literal color | Literal dimension | Semantic | Component |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `autocomplete/autocomplete.scss` | 7 | 25 | 3 | 0 | 0 | 0 | 2 | 0 | 0 |
| `badge/badge.scss` | 19 | 61 | 2 | 2 | 0 | 0 | 2 | 30 | 32 |
| `breadcrumb/breadcrumb.scss` | 4 | 12 | 3 | 0 | 0 | 0 | 0 | 3 | 4 |
| `button/button.scss` | 59 | 141 | 3 | 0 | 0 | 17 | 4 | 83 | 84 |
| `calendars/calendars.scss` | 140 | 470 | 6 | 3 | 13 | 4 | 45 | 0 | 0 |
| `card/card.scss` | 29 | 66 | 4 | 0 | 1 | 0 | 11 | 0 | 0 |
| `checkbox/checkbox.scss` | 18 | 36 | 3 | 5 | 0 | 0 | 1 | 0 | 0 |
| `chips/chips.scss` | 27 | 102 | 4 | 3 | 2 | 0 | 8 | 0 | 0 |
| `color-picker/color-picker.scss` | 20 | 89 | 3 | 5 | 3 | 1 | 12 | 0 | 0 |
| `datepicker/datepicker.scss` | 20 | 63 | 5 | 1 | 0 | 0 | 5 | 0 | 0 |
| `dialogue/dialogue.scss` | 11 | 31 | 3 | 0 | 0 | 0 | 1 | 2 | 4 |
| `dropdown/dropdown.scss` | 12 | 34 | 4 | 3 | 0 | 0 | 2 | 0 | 0 |
| `empty-state/empty-state.scss` | 4 | 11 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| `feed/feed.scss` | 23 | 69 | 5 | 0 | 0 | 0 | 7 | 0 | 0 |
| `icon/icon.scss` | 2 | 10 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| `input/input.scss` | 35 | 92 | 5 | 1 | 3 | 0 | 6 | 0 | 0 |
| `knob/knob.scss` | 9 | 23 | 4 | 1 | 1 | 0 | 0 | 4 | 4 |
| `paginator/paginator.scss` | 28 | 62 | 5 | 7 | 5 | 0 | 10 | 0 | 0 |
| `progress-bar/progress-bar.scss` | 10 | 14 | 3 | 1 | 0 | 0 | 0 | 3 | 5 |
| `radio-group/radio.scss` | 26 | 40 | 4 | 0 | 0 | 0 | 5 | 0 | 0 |
| `side-nav/side-nav.scss` | 17 | 60 | 5 | 6 | 10 | 0 | 4 | 10 | 12 |
| `slider/slider.scss` | 12 | 18 | 3 | 2 | 0 | 0 | 0 | 3 | 5 |
| `snackbar/snackbar.scss` | 17 | 44 | 5 | 0 | 0 | 0 | 2 | 16 | 17 |
| `stat/stat.scss` | 8 | 28 | 4 | 0 | 3 | 0 | 6 | 7 | 8 |
| `stepper/stepper.scss` | 29 | 77 | 7 | 0 | 2 | 0 | 13 | 0 | 0 |
| `tab/tab.scss` | 15 | 38 | 4 | 0 | 0 | 0 | 6 | 12 | 14 |
| `textarea/textarea.scss` | 31 | 88 | 5 | 1 | 3 | 0 | 3 | 0 | 0 |
| `toggle/toggle.scss` | 10 | 42 | 4 | 0 | 1 | 0 | 0 | 0 | 0 |
| `tree/tree.scss` | 12 | 43 | 2 | 0 | 1 | 0 | 4 | 0 | 0 |
| `theme/color-scheme.scss` | 6 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| `theme/fonts.scss` | 0 | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `theme/global.scss` | 6 | 17 | 1 | 9 | 0 | 1 | 2 | 0 | 0 |
| `theme/table.scss` | 19 | 54 | 5 | 0 | 5 | 0 | 22 | 0 | 0 |
| `theme/tokens.scss` | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |

## 2. Selector isolation and compatibility

169 root selector branches occur in the unencapsulated component stylesheets (including repeated source branches under scheme mixins).

| Root shape | Branches | Interpretation |
|---|---:|---|
| generic-class | 101 | Potential application class collisions; not every class is accidental. |
| native-element | 20 | Includes intentional native Button and qualified Radio rules. |
| element-anchor | 36 | EUI element prefix; still review descendants and slots. |
| prefixed-class | 10 | Namespaced, not inherently isolated from other instances. |
| host-pseudo-light | 2 | Review actual Stencil compilation; not a shadow boundary. |

### Findings and risk register

| ID | Source evidence | Risk / classification | Planned work |
|---|---|---|---|
| C01 | `tree/tree.scss:79,89`: `li:has(.selected):not(:has(> .children))`, `li:hover`; `.children`, `.chevron` at 28–54 | High: bare list selectors can match unrelated consumer lists when emitted globally. Also affect nested trees; confirm emitted output. | 5.02 scope to owner, external-list sentinel tests |
| C02 | `autocomplete`, `dropdown`, `chips` SCSS: `.rotate`, `@keyframes spin`, `.suggestion-list`; `.icon-end` also in Datepicker | High: shared class names and global animation name, menu item rules differ. Source collisions confirmed; runtime load-order behavior needs compiled fixtures. | 5.02 explicit portal identities, 5.04 shared declarations |
| C03 | `button/button.scss:20–35,40–330`: native `button[size]`, `button[variant]`, `button[mode]`, `button:disabled`; `.btn` and `.btn--*` | High compatibility risk: native selectors were explicitly retained in Phase 4. Broad disabled rule may also reach unrelated controls. | 5.02 separate intentional contract from accidental coverage; do not remove without migration review |
| C04 | `badge/badge.scss:3–` `.bdg` and `[color]`/`[type]` variants | Existing native class-based styling contract, see `COMPONENT-TOKENS.md`. | 5.02 preserve native usage; test prefixed alternative before deprecation |
| C05 | `global.scss:12–42`: body font, global autofill overrides, `eui-icon` flex; `table.scss:3–` `.eui--table` family | Intentional global theme/table API, but autofill affects external inputs and uses nine important declarations. Do not silently move body font or table styles. | 5.02/5.03 document global opt-in options and test native controls |
| C06 | `input/input.scss:3`, `textarea/textarea.scss:3`: `:host` with `shadow:false` | Review whether compiled styles match host; do not assume source selector is effective. | 5.02 inspect actual compiled output; maintain icon and native forwarding |
| C07 | `calendars/calendars.scss`: ten declared owners; `.eui--mntcard` etc. also used inside Datepicker | High shared-owner risk. Host-only scoping can break internal cards and popup rules. | 5.02/5.07 test all shared views and restored DOM |
| C08 | `input/input.scss:73–96,151–185`: icon bar nested padding versus compact variant | Historical compact clear-button fix relies on specificity. | 5.03 state comparison; retain square 24px default action geometry |
| C09 | `stepper/stepper.scss:42`: seven selector levels to SVG; `calendars/calendars.scss:652–722,965–1035`: six levels around packed events | High maintainability cost, not automatically a bug. | 5.03 flatten by role only after comparing state cascade |
| C10 | `side-nav/side-nav.scss:104`: hover width 200px important with hidden overflow and nowrap text | High at enlarged typography/long labels. | 5.06 test actual width constraints and focus/hover behavior |
| C11 | `tree/tree.scss:49`: expanded max-height 999px; `autocomplete/dropdown/chips` list max-height 200px | Tree may clip long expanded content; popup cap may be intentional scrolling. | 5.06 long-content tests, preserve scroll behavior |
| C12 | `button/button.scss:23,29,35`: fixed rem font sizes override base typography token; white text and transparent border literals | Runtime typography scale is not universally consumed by size variants. Existing default sizes must remain intact. | 5.05 add reviewed hooks/defaults, contrast evaluation in Phase 6 |
| C13 | `calendars/calendars.scss:668,678,981,991`: scrollbar RGBA; `color-picker/color-picker.scss:38`: HSL hue seed | Functional paint vs theme role. Hue seed is part of color selection; not blindly tokenized. | 5.05 classify; preserve algorithmic paint |
| C14 | Physical horizontal properties in 53 declarations, including Side Nav (10), Calendar (13), Paginator (5), Table (5), Input/Textarea (3 each) | Direction-sensitive review, not blanket conversion. Pointer coordinates and physical overlay placement may need physical axes. | 5.07 test LTR/RTL and actual runtime direction |
| C15 | Popup creation in Autocomplete, Dropdown, Chips (two), Datepicker, Color Picker; shared `positionOverlay()` | Detached from original host; descendant selectors can lose matches. Theme bridge copies registered values/font; cannot make descendant selectors match. | 5.02/5.07 keep explicit portal root classes and cleanup, test open switches/restore |
| C16 | Phase 4 theme hooks consumed by only eleven of 29 component sheets | Incremental adoption remains incomplete; 18 sheets do not consume registered semantic/component names. Icon has a separate intentional hook. | 5.05 migrate meaningful roles without changing original primitive defaults |

Paths in this table are relative to `src/components/` except `global.scss` and `table.scss`, which are under `packages/core/theme/`. Line numbers describe the unchanged v0.0.35 source, not compiled CSS.

## 3. Specificity and nesting

The source audit finds 215 rules at depth four or higher. Stepper reaches seven and Calendar six. The `!important` distribution is led by global.scss (9), Paginator (7), Side Nav (6), Checkbox (5) and Color Picker (5). Some declarations intentionally override browser or nested styles; replacing them indiscriminately could change behavior.

Representative specificity calculations (ID, class/attribute/pseudo-class, element/pseudo-element; ordinary Sass selector expansion, not a compiled build report):

- `.input-wrapper .input .icon-bar eui-icon` = (0,3,1); `.input-wrapper.compact eui-icon` = (0,2,1). The generic compact declaration loses; the existing `.input-wrapper.compact .input .icon-bar > eui-icon.clear-button` = (0,5,1) deliberately wins.
- `eui-stepper .stp .step .top .checkbox-icon eui-icon svg` = (0,4,3). This couples styling to structure; review direct role selectors instead of increasing specificity.
- `li:has(.selected):not(:has(> .children))` = (0,2,1); `li:hover` = (0,1,1). Restricting both to a tree boundary must preserve selected-over-hover ordering.
- `:where(:root[data-eui-scheme="dark"])` contributes (0,0,0). Preserve this shared scheme policy rather than introduce stronger root selectors.

5.03 should record before/after emitted selectors and computed property results for normal, hover, active, focus, selected, disabled, readonly, loading and validation states, including compound states. Do not remove `!important` just to improve a metric.

## 4. Duplication and reusable patterns

Exact ordered groups of at least three distinct properties recur in six cross-file groups among unencapsulated component styles. The report preserves declaration order and priority. Groups can still have different selectors, conditions or semantics; a match is a review candidate, not an extraction requirement.

| Repeated group | Recommendation |
|---|---|
| 15 declarations: suggestion/menu shell in Autocomplete, Chips and Dropdown | Strong shared popup shell candidate; Datepicker shares several but has distinct viewport geometry. |
| 6 declarations: Dropdown and Chips menu rows | Share row layout only after preserving selection and SVG paint differences. |
| 3 declarations: Input/Textarea host inner content | Inspect actual compiled `:host` behavior first. |
| 5 declarations: Input/Textarea icon action sizing | Shared text-control Sass mixin candidate, protect compact clear action. |
| 3 declarations: Input/Textarea number controls | Share layout without conflating component-specific controls. |
| 8 declarations: Input/Textarea alert geometry | Shared validation presentation candidate, protect placement. |

Calendar Day and Week also have closely related but not byte-identical event grids and scrollbar rules. Calendar, native Table and Datepicker should be reviewed together for shared layout rules, not merged simply because they all use grids. Prefer small parameterized Sass mixins with explicit inclusion sites over global utility selectors or a new CSS framework. Avoid changing generated CSS order without parity tests.

## 5. Token adoption and layout

954 of 1,974 counted declarations contain a CSS variable (48.3%, not a target or coverage of all visual values). 173 declarations consume semantic roles and 189 component hooks; these sets overlap. The 23 hex/rgb/hsl candidates include 17 in Button, four Calendar scrollbar declarations, one Color Picker hue and one autofill foreground. Transparent colors, hairlines, percentages, mathematical constants, animation positions and functional paint do not automatically need design tokens.

Preserve 91 primitive values, 40 semantic roles, 67 component hooks and `--icon-color`; continue local nested fallbacks. `verify:tokens` already protects registry ownership and scheme-specific fallbacks. When new roles are justified, update canonical registries, generation, metadata and tests together. Avoid unconditional root aliases that mask scoped primitive overrides.

5.06 responsive test matrix: 320/375/768/1024/1440px, scale 75/100/125/150%, English/Persian, LTR/RTL, long and empty labels, native form variants, constrained parents, open popup at viewport edges. Focus first on Side Nav hover width, Tree expanded height, Calendar event geometry and Datepicker's already approved min/max widths. Check geometry with actual rendered fonts and scrollbars; retain 72px default hour height, remeasurement from 4.08, and minimum Datepicker fit. The 231 layout declarations and 183 dimensional-literal candidates are an inventory, not failing tests.

5.07 direction checks: differentiate physical drag/positioning axes from logical inline spacing; inspect Calendar's explicit direction handling and Side Nav's LTR/RTL branches. Detached popup CSS needs its own stable ownership, while its theme, positioning and cleanup continue through the shared helper. Verify that any direction propagation reflects the owner and does not override a popup's intentional local direction.

## 6. Proposed CSS conventions

1. Retain light DOM by default. Choose shadow/scoped encapsulation only after reviewing slots, consumer customizations and runtime DOM movement.
2. Give internal rules explicit EUI ownership (host or dedicated namespaced root); use a portal root identity for body-mounted menus. Treat legacy `.btn`, `.bdg`, table utilities and native attributes as compatibility contracts rather than accidental internal classes.
3. Keep the global entry limited to documented theme policy, fonts, tokens and intentional utilities. Review global native input/disabled rules separately; provide migration options before narrowing a supported API.
4. Prefer flat role-based selectors, low specificity and controlled cascade order. Preserve `:where()` scheme gates. Avoid deep structure coupling and unnecessary `!important`; verify state conflicts before changing existing rules.
5. Use shared Sass for genuinely shared rules, keeping ownership and variation explicit. Namespace animation names and avoid global animation collisions.
6. Use semantic/component fallback chains for visual roles. Preserve existing defaults, scope precedence and consumer overrides. Do not force tokenization of geometry constants or functional colors.
7. Prefer logical inline/block properties where intent is logical. Preserve necessary physical coordinates and explicit directional behavior. Test intrinsic sizing, wrapping and overflow rather than prescribing fixed dimensions everywhere.
8. Verify with consumer sentinel markup, actual compiled components, theme switching and all six popup paths. Record legitimate global exceptions in a reviewed allowlist before creating a strict CSS gate.

## 7. Approved Phase 5 sequence

| Task | Target | Acceptance focus |
|---|---|---|
| 5.01 CSS architecture audit | 0.0.36 | This inventory, findings, conventions and plan; no runtime changes. |
| 5.02 Selector isolation and namespacing | 0.0.37 | Address C01/C02/C06/C07/C15; consumer sentinels, native contract preservation, explicit popup ownership; document compatibility decisions. |
| 5.03 Specificity and nesting cleanup | 0.0.38 | C05/C08/C09; preserve state/compound-state cascade, compare compiled selectors and computed styles. |
| 5.04 Shared styling foundations | 0.0.39 | Consolidate verified repeated menu/text-control rules without global pollution or selector/order regressions. |
| 5.05 Token adoption and CSS consistency | 0.0.40 | C12/C13/C16; meaningful role coverage, existing appearance, generate and verify registries. |
| 5.06 Responsive layout and sizing | 0.0.41 | C10/C11; intrinsic sizing, typography scale, compact variants, viewport and content matrix. |
| 5.07 RTL and detached overlay consistency | 0.0.42 | C14/C15; direction, placement, popup sizing, theme inheritance, close/disconnect restoration. |
| 5.08 CSS validation and compatibility review | 0.0.43 | Reviewed exceptions, strict regression safeguards, compiled integration/visual baseline and documentation. |

Versions are provisional if hotfixes are needed. Full accessibility, form behavior, component hardening and formal visual regression infrastructure are later roadmap phases. Do not claim WCAG conformance or comprehensive browser coverage from this audit.

## 8. Verification and limitations

The audit is informational: findings intentionally do not fail the build. Six permanent tests verify selector list splitting, source nesting/counting, token and literal detection, encapsulation separation, shared/missing association and repetition fixtures, and real-source inventory. The source-only report cannot prove runtime leakage, actual compiled specificity, CSS validity or visual differences. No browser test or fresh Sass/Stencil build was used for this audit release. Full compilation and the existing real Sass regression require the installed developer toolchain. The original component and theme styles are unchanged, so the current approved appearance remains the baseline for the next task.

## Follow-up: EUI-5.02

The v0.0.37 isolation work is recorded in `CSS-ISOLATION.md`; this document remains the historical v0.0.36 audit baseline.

## Follow-up: EUI-5.03

See `CSS-SPECIFICITY.md` for the v0.0.38 targeted nesting, state-cascade and autofill changes. The original inventory and source line references above remain the historical v0.0.35 audit baseline.

## Follow-up: EUI-5.04

See `CSS-FOUNDATIONS.md` for the shared menu and text-control declaration mixins, metadata and strict token validation changes. The v0.0.35 inventory above remains the historical baseline. The source audit counts physical declaration definitions rather than expanded Sass copies.
