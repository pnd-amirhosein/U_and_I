# Events and imperative methods

EUI 0.0.92 · EUI-10.04

The manifest at `@ilecy/ensemble-ui/metadata/manifest.json` adds optional schema-1 `events` and `methods` arrays on each component (empty when none are declared). The records describe decorated source declarations; they are not a semantic type resolver, generated framework bindings, or a guarantee of emission for every declared event. The event `name` is its TypeScript member and `event` is the exact DOM event name. `detailType` is the declared EventEmitter generic, or `null` when omitted (not a claim that the actual detail is null). `bubbles`, `composed` and `cancelable` describe Stencil propagation settings, with omitted options defaulting to true. A cancelable event is not necessarily a veto: existing emitters do not use `defaultPrevented` to roll back their actions. `deprecated` reflects an actual source marker, not our preference for newer events. Method parameters and return types are source declaration text.

## Value events and ownership

Use `valueChange` for domain/model updates rather than subscribing to both it and legacy notifications. Read `CustomEvent.detail` (not `event.target.value`); use the exact camelCase DOM name. In controlled mode the notification is a proposed value, which the consumer must explicitly accept by writing the value. In uncontrolled mode the component commits its own value. External model assignments, form resets and initialization do not themselves emit canonical user-change notifications. Imperative `clearValue()` is a request and may emit when applicable. Disabled/readonly interactions are guarded by the component. Most canonical notifications suppress unchanged accepted values; Checkbox cycles and Chips selection toggles have their own rules. Legacy notifications may still fire for repeated activation. There are 14 canonical decorated `valueChange` events (including Checkbox), of which 13 explicitly use bubbling, composed, noncancelable propagation; Checkbox retains its original cancelable default. Neither this mission nor the manifest changes runtime event behavior.

```ts
const slider = document.querySelector('eui-slider')!;
slider.addEventListener('valueChange', (event) => {
  const ratio = (event as CustomEvent<number>).detail;
  slider.value = ratio; // accept when the app owns the value
});
```

Use the framework-generated output names in Angular, React or Vue; their existing Forms adapters already handle canonical values. Do not separately subscribe to legacy model events when the Forms adapter owns the update. Framework-specific usage examples are planned for 10.07.

## Compatibility notes

- Input and Textarea legacy `change` has two payload shapes: a native change Event or `{ value: string }` for numeric step actions. `clear` emits null. `keyDown`, `keyUp` and `keyPress` forward keyboard events rather than domain values. Numeric Input still uses string domain values.
- Dropdown and Autocomplete `itemSelected` reports the selected item. Chips declares the same name but the current implementation does not emit it; use its array-valued `valueChange` for toggles, removals and clear.
- Datepicker `dateChanged` reports a selected Date; `valueChange` additionally covers clear with null. Datepicker emits dateChanged before popup cleanup and valueChange after cleanup.
- Radio `selected` is a child activation notification; use Radio Group `valueChange` for the group model. The group canonical type includes null but its activation path emits a string. Checkbox uses the strings `'null'`, `'false'`, `'partial'`, `'true'`; never treat them as booleans. Its additional manual `change` has no supplied detail.
- Supporting calendar events communicate date/view changes among Calendar subcomponents. Their declarations are not new events declared by the root Calendar. A bubbling descendant event is not necessarily a stable root-level API.
- Empty State actions and Snackbar dismissal emit without an explicit detail argument. Snackbar requests dismissal rather than setting the externally owned `open` property.
- Three explicitly constructed CustomEvent occurrences are outside the decorated manifest arrays: Input and Textarea dispatch `blur` with the native focus event in detail, bubbling (default composed/cancelable false); Checkbox dispatches `change` with bubbling and composed true (default cancelable false). Native events and forwarded descendant events are also not exhaustively inventoried by this reference.

## Public methods

Wait for custom-element registration and connection before calling async methods. All 24 declared methods are parameterless. `setFocus` does not accept a value. `clearValue` respects interaction and ownership; for controlled components the caller must accept the requested value. `open` is guarded against unavailable/locked states and may be a no-op; Autocomplete awaits suggestion loading, not a guarantee of a visible popup. `close` cleans up owned popups or discards Color Picker drafts; it does not accept a new value. Input/Textarea `validate()` evaluates the accepted value, reveals feedback and resolves to `ValidationResult` (`{ valid: true } | { valid: false; message?: string }`), without emitting blur or a value event. The Promise return does not certify paint or focus success. No new methods are introduced.

```ts
await customElements.whenDefined('eui-input');
const field = document.querySelector('eui-input')!;
await field.setFocus();
const result = await field.validate();
if (!result.valid) console.log(result.message);
```

## Complete decorated event and method inventory

The following declaration tables are generated from the same manifest records as the public metadata. Descriptions live with the actual declarations. `npm run verify:metadata` checks the metadata against source; it does not run the component or guarantee the correctness of all behavioral prose.

### `eui-auto-complete`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `itemSelected` | `any` | yes / yes / yes | Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization. |
| `valueChange` | `unknown` | yes / yes / no | Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs; query text is not the selection. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty selection and cancel outstanding suggestion work. |
| `close(): Promise<void>` | Close suggestions and invalidate any pending fetch. |
| `open(): Promise<void>` | Fetch suggestions for the current query unless already open or fetching. |
| `setFocus(): Promise<void>` | Focus the internal text control when enabled. |

### `eui-breadcrumb`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `itemClick` | `BreadcrumbData` | yes / yes / yes | Activated breadcrumb record, emitted after its optional action callback returns. |

### `eui-calendar-header`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dateChange` | `Date` | yes / yes / yes | Supporting calendar header notification carrying a copy of the validated navigation date when interactive. |
| `viewChange` | `CalendarViewEnum` | yes / yes / yes | Supporting calendar header notification carrying the selected valid CalendarViewEnum when interactive. |

### `eui-calendar-navigator`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dateChange` | `Date` | yes / yes / yes | Supporting calendar navigator notification carrying a copy of the valid next navigation date when interactive. |

### `eui-checkbox`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `valueChange` | `'null' \| 'false' \| 'partial' \| 'true'` | yes / yes / yes | Canonical state-cycle notification carrying one of the four string states, not a boolean or null. Emitted on a permitted cycle before the separate native-style change event; in controlled mode it is a request. |

### `eui-chips`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `itemSelected` | `any` | yes / yes / yes | Legacy declaration retained for compatibility; the current Chips implementation does not emit it. Subscribe to valueChange for selection changes. |
| `valueChange` | `unknown[]` | yes / yes / no | Canonical notification carrying a replacement array of selected items on toggle, effective removal or clear; not the search query. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty selection array, not merely an empty search query. |
| `close(): Promise<void>` | Close both owned popups without changing the selection. |
| `open(): Promise<void>` | Open the suggestions list (not the selected-items counter menu). |
| `setFocus(): Promise<void>` | Focus the search input when enabled. |

### `eui-color-picker`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `changed` | `string` | yes / yes / yes | Legacy confirmation notification carrying the confirmed hex string, even when unchanged; precedes valueChange when the color differs. |
| `valueChange` | `string` | yes / yes / no | Canonical notification carrying a proposed valid confirmed hex string when it differs; not emitted for editor drafts or cancellation. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `close(): Promise<void>` | Close the editor and discard its unconfirmed draft. |
| `open(): Promise<void>` | Open the editor using the last confirmed color. |

### `eui-datepicker`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dateChanged` | `Date` | yes / yes / yes | Legacy selection notification carrying a Date copy; emitted on date selection before any valueChange. Clearing uses valueChange instead. |
| `valueChange` | `Date \| null` | yes / yes / no | Canonical notification carrying a proposed Date or null on clear when the accepted selection differs. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty selection and close the popup. |
| `close(): Promise<void>` | Close the popup and dispose its resources, even when locked. |
| `open(): Promise<void>` | Open the popup if available; repeated calls leave an open popup unchanged. |
| `setFocus(): Promise<void>` | Focus the internal text control when enabled. |

### `eui-day-view`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dayClick` | `Date` | yes / yes / yes | Supporting calendar day activation carrying a Date copy from permitted day or event-area interaction. |

### `eui-decade-card`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `yearClick` | `Date` | yes / yes / yes | Supporting decade card notification carrying a copy of the selected valid year date when interactive. |

### `eui-dropdown`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `itemSelected` | `any` | yes / yes / yes | Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization. |
| `valueChange` | `unknown` | yes / yes / no | Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty selection and close the popup. |
| `close(): Promise<void>` | Close the popup and dispose its resources, even when locked. |
| `open(): Promise<void>` | Open the popup if available; repeated calls leave an open popup unchanged. |
| `setFocus(): Promise<void>` | Focus the internal text control when enabled. |

### `eui-empty-state`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `primaryClick` | (generic omitted) | yes / yes / yes | Primary action activation while the displayed action is still current; emitted without a detail argument. |
| `secondaryClick` | (generic omitted) | yes / yes / yes | Secondary action activation while the displayed action is still current; emitted without a detail argument. |

### `eui-input`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `change` | `any` | yes / yes / yes | Legacy mixed-payload notification: native change Event or { value: string } for numeric step actions. Use valueChange for model synchronization. |
| `clear` | `any` | yes / yes / yes | Legacy clear-action notification with null detail; precedes valueChange if the accepted text differs from empty. |
| `keyDown` | `any` | yes / yes / yes | Forwarded native keydown KeyboardEvent in detail; not a value-change notification. |
| `keyPress` | `any` | yes / yes / yes | Forwarded native keypress KeyboardEvent in detail; browser-dependent legacy keyboard event. |
| `keyUp` | `any` | yes / yes / yes | Forwarded native keyup KeyboardEvent in detail; not a value-change notification. |
| `valueChange` | `string` | yes / yes / no | Canonical text notification carrying the proposed string (including numeric text); emitted on committed edits, clear or step when the value differs. IME drafts are not committed. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty text value, respecting interaction locks and ownership. |
| `setFocus(): Promise<void>` | Focus the native text control when enabled. Readonly controls may be focused. |
| `validate(): Promise<ValidationResult>` | Evaluate the accepted value and reveal feedback without emitting a blur or value event. |

### `eui-month-card`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dayClick` | `Date` | yes / yes / yes | Supporting month card notification carrying a copy of the selected valid day when interactive. |

### `eui-month-view`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dayClick` | `Date` | yes / yes / yes | Supporting calendar month cell activation carrying the corresponding local Date on permitted pointer or keyboard activation. |

### `eui-paginator`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `currentPage` | `any` | yes / yes / yes | Legacy valid page activation, carrying a one-based page number even if already selected; precedes valueChange when the page differs. |
| `valueChange` | `number` | yes / yes / no | Canonical notification carrying the proposed valid one-based page number when it differs. Controlled ownership makes this a request rather than an automatic model write. |

### `eui-radio`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `selected` | `string` | yes / yes / yes | Native radio change notification carrying this radio value when interaction is permitted; use the group valueChange for group selection. |

### `eui-radio-group`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `changed` | `string` | yes / yes / yes | Legacy accepted radio activation carrying the string value; precedes valueChange when the selection differs. |
| `valueChange` | `string \| null` | yes / yes / no | Canonical notification carrying the proposed selected radio value when it differs; the declared domain also permits null. Controlled ownership makes this a request rather than an automatic model write. |

### `eui-slider`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `change` | `number` | yes / yes / yes | Legacy numeric ratio notification rounded to two decimal places on a permitted value request; precedes valueChange when the rounded ratio differs. |
| `valueChange` | `number` | yes / yes / no | Canonical notification carrying the proposed ratio rounded to two decimal places when it differs from the accepted rounded value. Controlled ownership makes this a request rather than an automatic model write. |

### `eui-snackbar`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dismissing` | `void` | yes / yes / yes | Dismissal request from the close action or elapsed timer, emitted without a detail argument at most once per open cycle; the consumer owns open. |

### `eui-stepper`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `stepSelect` | `number` | yes / yes / yes | Legacy valid step activation carrying a zero-based index; precedes valueChange when the selected index differs. |
| `valueChange` | `number` | yes / yes / no | Canonical notification carrying the proposed zero-based step index when it differs. Controlled ownership makes this a request rather than an automatic model write. |

### `eui-tab`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `itemSelected` | `any` | yes / yes / yes | Legacy tab activation carrying a zero-based index; precedes valueChange when the selected index differs. |
| `valueChange` | `number` | yes / yes / no | Canonical notification carrying the proposed zero-based tab index when it differs. Controlled ownership makes this a request rather than an automatic model write. |

### `eui-textarea`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `change` | `any` | yes / yes / yes | Legacy mixed-payload notification: native change Event or { value: string } for numeric step actions. Use valueChange for model synchronization. |
| `clear` | `any` | yes / yes / yes | Legacy clear-action notification with null detail; precedes valueChange if the accepted text differs from empty. |
| `keyDown` | `any` | yes / yes / yes | Forwarded native keydown KeyboardEvent in detail; not a value-change notification. |
| `keyPress` | `any` | yes / yes / yes | Forwarded native keypress KeyboardEvent in detail; browser-dependent legacy keyboard event. |
| `keyUp` | `any` | yes / yes / yes | Forwarded native keyup KeyboardEvent in detail; not a value-change notification. |
| `valueChange` | `string` | yes / yes / no | Canonical text notification carrying the proposed string; emitted on committed edits, clear or step when the value differs. IME drafts are not committed. Controlled ownership makes this a request rather than an automatic model write. |

| Async signature | Behavior |
| --- | --- |
| `clearValue(): Promise<void>` | Request an empty text value, respecting interaction locks and ownership. |
| `setFocus(): Promise<void>` | Focus the native text control when enabled. Readonly controls may be focused. |
| `validate(): Promise<ValidationResult>` | Evaluate the accepted value and reveal feedback without emitting a blur or value event. |

### `eui-toggle`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `valueChange` | `number` | yes / yes / no | Canonical notification carrying the proposed zero-based enabled item index when it differs. Controlled ownership makes this a request rather than an automatic model write. |
| `valueChanged` | `number` | yes / yes / yes | Legacy enabled item activation carrying a zero-based index; precedes valueChange when the selected index differs. |

### `eui-week-view`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `dayClick` | `Date` | yes / yes / yes | Supporting calendar week cell activation carrying the corresponding local Date on permitted pointer or keyboard activation. |

### `eui-year-card`

| Event | Declared detail | Bubbles / composed / cancelable | Behavior |
| --- | --- | --- | --- |
| `monthClick` | `Date` | yes / yes / yes | Supporting year card notification carrying a copy of the selected valid month date when interactive. |
