# v0.0.20 migration: Value ownership (EUI-3.04)

## Compatibility and initialization

No existing public property or event declaration is removed or retyped. This release adds two deliberately different migration paths to avoid silently turning existing mutable bindings into strict controlled components.

| Components | Controlled mode | Uncontrolled initial value |
| --- | --- | --- |
| Input, Textarea, Checkbox, Radio Group, Slider, Toggle, Tab, Paginator | Explicit `valueMode="controlled"` at initialization; `value` is the accepted domain value | `defaultValue` (one time); legacy mutable behavior is retained by default |
| Stepper | Existing request-only behavior by default, or explicit `valueMode="controlled"` | `defaultValue` with no `value`, or explicit `valueMode="uncontrolled"` |
| Dropdown, Datepicker | Initial `value !== undefined` | `defaultSelection` (one time) |
| Autocomplete, Chips, Color Picker | Initial `value !== undefined` | `defaultValue` (one time) |

For existing mutable controls, `valueMode` is `'controlled' | 'uncontrolled'`. Mode is captured during `componentWillLoad`, not inferred again during rendering. In controlled mode the component never commits a user-requested value to its owned legacy value properties. Default props are ignored. If no canonical `value` is supplied, use the existing default or fallback (Radio Group uses null rather than legacy `selected`). In the legacy/self-managed mode, a supplied `defaultValue` seeds the component once, taking precedence over the existing initial value; subsequent `defaultValue` assignments are not resets. The original imperative `value` writes remain supported and silent for existing mutable controls, including self-managed mode. This is a compatibility exception to strict uncontrolled input-only props. Slider stores its visual ratio internally, as before. Stepper's explicit self-managed mode uses internal state and ignores later `value` and `currentStep` changes. Existing legacy initialization rules continue where neither new mode nor default is supplied.

For the five new selection-domain props, supply the initial value before the first load to opt into controlled mode. `null`, `false`, `0`, `''` and `[]` are not absent. An absent (`undefined`) initial `value` selects internal ownership. An uncontrolled instance ignores subsequent assignments to its new `value` input; remount to change ownership. If data will arrive asynchronously, initialize controlled scalar selection to `null`, Chips to `[]` and Color Picker to a valid hex string. Do not initialize with `undefined` and expect later assignments to switch ownership. In controlled mode, `undefined` later acts as empty selection for Dropdown, Autocomplete, Chips and Datepicker; an invalid or absent Color Picker value is ignored. The new uncontrolled selection props are inputs, not getters for internal state: subscribe to `valueChange` to observe it. Use replacement arrays/objects/Dates for external changes rather than mutating them in place.

## Domain values and legacy display values

| Component | New `value` domain | Initial default |
| --- | --- | --- |
| Dropdown | Arbitrary selected item (`unknown`), null = empty | `defaultSelection?: unknown` |
| Autocomplete (`eui-auto-complete`) | Arbitrary selected item (`unknown`), null = empty | `defaultValue?: unknown` |
| Chips | `unknown[]`, empty = `[]` | `defaultValue?: unknown[]` |
| Datepicker | `Date \| null` | `defaultSelection?: Date \| null` |
| Color Picker | Confirmed hex string | `defaultValue?: string` |

Dropdown's existing `defaultValue: string` remains a watched display-text property for legacy callers. When the new selection API is initialized, it is ignored. Datepicker's existing `defaultValue: string` and `date: Date` remain declared; `date` provides the legacy initial navigation context. `defaultSelection` is separate because changing the old string props to object/Date would break consumer code. Selection text is derived from the display field. Managed Dropdown/Autocomplete search remains a draft: typing is not a selection change; closing without choosing restores the committed label. Legacy search behavior is retained when neither new selection prop is supplied. Parent selection changes cancel pending Autocomplete results. Null is reserved for empty scalar selection; null items are not a distinct selection. Falsy non-null values are preserved.

Chips copies incoming arrays and emits a fresh array on a requested effective selection change. Item identity and existing deep equality semantics remain unchanged; objects are not cloned. External controlled updates close stale detached menus. The Chips text clear action remains query-only; clearing the whole selection is a controlled assignment of `[]` or individual removals.

Datepicker copies valid external Dates, distinguishes empty selection from calendar navigation, and compares local calendar days. With managed selection, day requests use the actual cell date (including adjacent-month cells), typed text is reconciled to the selected date, and clearing closes rather than toggles the popup. Invalid external Dates are empty. The month card gains an additive `selectionControlled` boolean to follow the Datepicker's accepted date and show no highlight for an empty selection. Standalone month cards retain their previous local highlight behavior by default. The older `date`/legacy display behavior remains in effect when neither new selection prop is initialized.

Color Picker normalizes supplied valid three/six-digit hex values to uppercase six-digit form. Invalid external values leave the last confirmed color unchanged. An external accepted color update dismisses the current draft. Cancel/outside click do not commit; controlled confirmation only requests a value. Existing legacy event `changed` continues to report confirmation.

## Event ownership

A canonical `valueChange` is a request in controlled mode and a notification after local update in uncontrolled mode. A parent can accept, transform or reject a request. A rejected request leaves the accepted component value unchanged. Repeated attempts to request a different value may emit again if the parent still has not accepted it; this is not an event feedback loop. Assignments from the parent, initialization, defaults and reconciliation do not emit new canonical notifications. Legacy events retain their payload types and action semantics (including Checkbox's existing event options). Native input/change propagation remains in place. Input excludes its own `value` attribute from automatic forwarding, so a stale host attribute cannot override the accepted native input value; explicit `nativeAttrs` precedence is unchanged. Controlled text inputs restore unaccepted native edits after the event dispatch via a microtask; applications should apply accepted text promptly. Native input, IME/composition, cursor preservation and generated framework integration should receive real-browser validation; source fixtures are not a substitute for these tests.

## Angular examples (after regenerating wrappers)

```html
<!-- Existing mutable bindings continue to work unchanged. -->
<eui-input [value]="name"></eui-input>

<!-- Strict controlled text: application owns the accepted value. -->
<eui-input [valueMode]="'controlled'"
           [value]="name"
           (valueChange)="name = $event.detail"></eui-input>

<!-- Self-managed text: initial default is not a live reset. -->
<eui-input [defaultValue]="'Initial text'"></eui-input>

<!-- Domain value is the selected object, not its display title. -->
<eui-dropdown [data]="products" displayField="title"
              [value]="selectedProduct"
              (valueChange)="onProductChange($event.detail)"></eui-dropdown>

<eui-datepicker [value]="selectedDate"
                (valueChange)="selectedDate = $event.detail"></eui-datepicker>

<eui-chips [defaultValue]="initialItems"
           [data]="products" displayField="title"></eui-chips>
```

Initialize `selectedProduct` and `selectedDate` with null, not undefined. Use a typed application handler to narrow the Dropdown's `unknown` event payload. In Angular wrappers prefer the property binding `[valueMode]="'controlled'"` and `[defaultValue]` when available; the HTML attributes are kebab-case for new primitives. Object, Date and array contracts require property bindings, not string attributes. Exact generated wrapper signatures need a fresh build. Use `valueMode="controlled"` and `onValueChange` in React, `value-mode="controlled"` and `@valueChange` in Vue, and element properties plus `addEventListener('valueChange', ...)` in raw Web Components. Do not subscribe to both legacy and canonical events for the same action unless intentionally observing both.

## Verification

The new permanent source-fixture suite covers initialization, one-time defaults, accepted and rejected requests, silent external writes, falsy/null selections, array identity, native input reconciliation, asynchronous Autocomplete invalidation, Datepicker highlighting and Color Picker commit/cancel. The normal workflow is `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. Regenerate wrappers; no generated source or dependency versions were edited by this migration. Native form integration, interaction state contracts, validation policy and public reset methods remain scheduled for later tasks.
