# EUI 0.0.19: canonical value notifications

EUI-3.03 | Additive event migration from 0.0.18

## Contract

New value-bearing events use `@Event({ bubbles: true, composed: true, cancelable: false })` with the exact camelCase event name `valueChange`. The payload is `CustomEvent.detail`, not an event envelope. Programmatic property writes, initialization and validation alone do not notify. Repeating an unchanged effective value does not emit the new notification. Existing mutable value ownership and Stepper's externally managed behavior remain unchanged until EUI-3.04.

| Component | `valueChange` detail | Legacy contract retained |
| --- | --- | --- |
| Input, Textarea | `string` (typing, numeric stepping, clear) | `change`, `clear`, keyboard events; native change and numeric `{ value }` legacy shapes |
| Dropdown, Autocomplete | `unknown` (original selected item, or null) | `itemSelected` original item |
| Chips | `unknown[]` (fresh shallow snapshot of selection) | `itemSelected` declaration remains, historically not emitted |
| Radio Group | `string \| null` (user radio choice currently string) | `changed` string |
| Slider | `number` (0–1, rounded to two decimals) | `change` retains per-pointer-update behavior |
| Toggle | `number` (zero-based index) | `valueChanged` index |
| Tab | `number` (zero-based index) | `itemSelected` index |
| Stepper | `number` (requested zero-based index) | `stepSelect` index |
| Paginator | `number` (one-based page) | `currentPage` index |
| Datepicker | `Date \| null` (selected local date or clear) | `dateChanged` Date on selection only |
| Color Picker | `string` (confirmed hex) | `changed` hex on confirmation |
| Checkbox | existing four-state union | existing `valueChange` and synthetic `change` unchanged, including decorator defaults and emission timing |

Thirteen new events; Checkbox already implements the name and is grandfathered for this release. Existing action events, Calendar navigation events, Radio item events, Progressbar and Knob remain unchanged. Where a legacy event already fires, it still fires as before, even when canonical duplicate suppression applies. Chips does not start emitting its dormant legacy event. Subscribe to **one** event contract per action; when listening to both, expect both notifications on an effective change. New events are emitted at the user action, after local state update; legacy callbacks continue at their original point in the action.

## Value details

- Input/Textarea keep strings, including numeric text. Clearing emits `''` only when the previous value was nonempty. Native `input`, `change` and the legacy events are not replaced. Validation still runs as before.
- Dropdown/Autocomplete keep an internal committed item separate from search text. Scalar selection uses `Object.is` identity (not label equality); two distinct object references can have the same label. The original item reference is emitted. `null`/`undefined` represent no selection in the new contract; legacy selection still emits the original item. `0`, `false`, `''` remain valid. Query editing alone does not change committed selection. Explicit clear emits null once if an item was committed. External Dropdown `defaultValue` is legacy display text, not selected data; changing it resets the internal committed item silently. Autocomplete clear also invalidates pending fetch results and closes suggestions. No public selection value prop is added yet.
- Chips emits a fresh array on add, toggle-remove and delete from either UI; deletion of an absent item and clearing only the search query do not notify. Records are retained by reference. Existing `deepEqual` matching semantics remain.
- Slider compares rounded values, not intermediate fractions. External writes remain silent. Tab, Toggle, Paginator and Radio Group retain the existing mutable behavior. Stepper emits a requested index but does not mutate `value`; the parent may reject it. Repeated requests to an unaccepted step remain valid requests.
- Datepicker preserves the legacy selected-date calculation and navigation behavior. Re-selecting the same local calendar day does not send a new canonical event. The canonical Date is a separate Date instance with the same timestamp. Clear now leaves the displayed input empty, emits null once, and keeps the last date as navigation context; the legacy `dateChanged` event does not emit null. Initial displayed date and legacy `date`/`defaultValue` behavior are unchanged; external canonical value ownership is deferred to EUI-3.04. Adjacent-month date calculation is not revised here.
- Color Picker publishes only confirmation of a changed color. Reopening starts from the last confirmed color, including the initial black value; cancel/outside dismissal/disconnect do not promote drafts. Repeated confirmation still emits legacy `changed` but not another canonical change. No public color value property is introduced in this release.

## Event boundaries

Dropdown, Autocomplete, Chips and Datepicker contain a private Input; Calendar Header contains a private Dropdown. Attach `internalValueChangeListener` at those child boundaries so their canonical events do not bubble as parent selection events. Color Picker attaches the same callback to its body-mounted private hex input with its popup AbortSignal. Native input/change and legacy events continue to propagate as before. This is ordinary bubble-phase propagation control, not event privacy: capture-phase listeners can still see original child events. Delegated consumers should check `event.target` if they need to distinguish independent nested components.

## Usage after regenerating wrappers

```html
<!-- Native custom element -->
<eui-input></eui-input>
```

```ts
const control = document.querySelector('eui-input');
control?.addEventListener('valueChange', event => {
    console.log(event.detail); // string
});
```

```html
<!-- Angular: bind the canonical event only -->
<eui-input [value]="username" (valueChange)="username = $event.detail" />
```

React and Vue adapters are generated from Stencil's event metadata. Expected React handler: `onValueChange={event => setUsername(event.detail)}`. Expected Vue handler: `@valueChange="username = $event.detail"`. Verify the exact regenerated wrapper declarations and event binding shape in the corresponding showcases before approval. The existing mutable model is transitional and these examples do not promise strict controlled behavior.

## Verification

`npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`. Rebuild before using new events from generated wrappers. If compiling TypeScript consumer code against an old package, refresh the local package dependency and generated declarations. Test both legacy and new events, native input bubbling, child event boundaries, clear, selection with duplicate labels, Slider rounding, and Color Picker cancel/reopen. Component-source tests use mocked Stencil decorators/JSX and Floating UI, not freshly compiled web components. Full browser and framework smoke tests remain the maintainer's acceptance gate.
