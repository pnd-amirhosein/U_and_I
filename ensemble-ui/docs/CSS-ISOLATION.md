# CSS selector ownership and portal namespacing

EUI-5.02 · v0.0.37 · approved baseline v0.0.36

## Scope and design

Light DOM remains the default; Checkbox retains its existing shadow root. Scope internal root selectors to the actual owning custom element using `:where(eui-...)` (zero added specificity). Use a direct-child combinator for known render roots and descendant guards for nested roles. Retain existing DOM class names, state names, slots, public properties, events and methods. The CSS changes do not introduce a new cascade layer, global reset or encapsulation mode.

The audit in `CSS-ARCHITECTURE-AUDIT.md` remains the historical baseline. This task addresses C01, C02, C06, C07 and the ownership portion of C15, and narrows C03's accidental disabled styling. Twenty-one component stylesheets change; all existing token references, primitive values and semantic/component registries remain intact.

## Owner guards

For example, `.crd` becomes `:where(eui-card) > .crd`; `.input-wrapper` becomes `:where(eui-input) > .input-wrapper`. This keeps the original class specificity, so a consumer selector that overrode it before still has the same cascade weight. Input and Textarea's redundant light-DOM `:host` blocks are removed, not activated: the old compiled collection contains bare `:host .input`/`:host .icon-bar` and analogous Textarea selectors, which do not match in the document light DOM. Their existing flex/layout declarations remain in place.

Tree's generic classes are guarded by `:where(eui-tree)`. Its bare `li:hover` and `li:has(.selected):not(:has(> .children))` rules additionally require `:where(eui-tree .tree)`, preserving the original list-state specificity. Radio group styles require the `eui-radio-group` owner, and standalone disabled/readonly Radio rules require `eui-radio`. Calendar's ten shared card/view roots each require their own custom element, not the outer Calendar; internal cards in Datepicker remain matched after movement to body. No Calendar geometry rules change.

## Body-mounted popup identities

| Owner/path | Existing class retained | New styling class |
|---|---|---|
| Autocomplete | `suggestion-list` | `eui-autocomplete-suggestions` |
| Dropdown | `suggestion-list` | `eui-dropdown-suggestions` |
| Chips suggestions | `suggestion-list` | `eui-chips-suggestions` |
| Chips selected items | `chips-menu` | `eui-chips-selected-menu` |
| Datepicker | `date-context-menu` | `eui-datepicker-menu` |
| Color Picker | `color-picker-popup` | `eui-color-picker-popup` |

The old class remains on each popup for existing application selectors; EUI's own rules match the new owner identity. The namespaced classes are present before append/positioning; Datepicker queries its new class and retains it on restoration. Creation, positioning, token/font bridging, event handling and cleanup continue through the existing methods. Chips uses a dual-context guard for its internal chip and detached selected-items menu. The generic `.icon-end` and `.rotate` rules are guarded by each owner; the `spin` keyframe names become `eui-autocomplete-spin`, `eui-dropdown-spin` and `eui-chips-spin`. Existing active loading indicators already use their own namespaced animations; no new loading behavior is introduced.

## Intentional compatibility boundaries

- Native Button `.btn` / `.btn--*` and documented `button[size]`, `button[variant]`, `button[mode]` selectors remain global. Disabled styling now requires one of the recognized classes/attributes, keeping its original specificity. A plain disabled native button no longer receives EUI-specific colors, cursor or opacity. To retain the EUI treatment, use `.btn` or an existing supported variant/size/mode.
- Native Badge `.bdg`/variant class contracts, global `.eui--table`, fonts, tokens, scheme selectors and global autofill rules remain unchanged. Autofill review is deferred to 5.03.
- Internal class names are not renamed; consumers who intentionally styled unrelated native elements by applying internal classes (e.g. `.crd` or `.suggestion-list`) must now use the actual component or own their styling. The new popup names can be used to target one popup type.
- This is outgoing isolation, not a shadow boundary. Consumer CSS can still style EUI internals, and broad descendant rules can still match similarly named slotted/nested content within an owner. Nested instance isolation and state specificity are separate review topics. There is no claim of absolute CSS collision immunity.
- Autocomplete's own item rule is intentionally independent of Dropdown/Chips flex, row reversal, selected SVG fill and gap. When those styles were loaded together before, they could change Autocomplete items. Autocomplete now uses its own original item styling rather than relying on that accidental cascade. Popup height, borders, colors and transitions remain unchanged.

## Measurement and verification

| Source audit metric | v0.0.36 | v0.0.37 |
|---|---:|---:|
| Light-DOM root branches | 169 | 167 |
| Generic class branches | 101 | 44 |
| Native element branches | 20 | 12 |
| EUI owner anchors | 36 | 100 |
| EUI-prefixed class branches | 10 | 11 |
| Light-DOM `:host` branches | 2 | 0 |
| Source style rules | 685 | 681 |
| Counted declarations | 1974 | 1968 |
| Token-consuming declarations | 954 | 954 |
| Deeply nested rules | 215 | 215 |
| Important declarations | 50 | 50 |

The audit recognizes the narrow `:where` owner guards, not arbitrary functional selectors. Button/Badge account for all remaining generic and native root branches. Counts are source diagnostics, not a computed cascade proof. The six declaration removals are the two redundant three-declaration light-DOM `:host` blocks. Naming/guard changes do not otherwise alter declaration values (except the three animation identifiers).

Nine permanent regression groups verify root ownership, Tree states, guard classification, portal CSS/keyframes, actual handwritten creation of all six portal paths, Datepicker DOM restoration and native/shared Calendar contracts. The existing real Sass test compiles all scheme consumers where Dart Sass is installed.

Local Chromium checks used a temporary expansion of the handwritten SCSS subset (including scheme mixin gates and Sass variables), not a fresh Stencil/Sass build. Twelve configurations crossed OS light/dark, explicit light/dark/system and LTR/RTL. Tested owner styles were compared before/after; external sentinel markup was compared to no component styles, portal styles were compared in reversed stylesheet order, and Tree hover was forced in system mode. 13,508 individual computed-property/state assertions passed. Tests do not establish complete visual parity: dimensions and transitions were excluded from the broad comparison, Autocomplete's intended item layout correction was checked separately, and the full compiled framework integration and actual Sass compilation require the developer's installed tooling.

Manual validation after rebuild: open all six popup paths concurrently where feasible, close/reopen Datepicker in each view, check compact input clear icon, Tree selected/hover/expand, native styled and plain disabled buttons, Badge, ordinary application lists and menus, Calendar standalone views and light/dark/system in LTR/RTL. Existing theme playground overrides should continue to apply. EUI-5.03 will address nesting and state specificity; 5.07 handles RTL/overlay behavior and 5.08 the reviewed CSS gate.
