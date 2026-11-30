# v0.0.24 – Public component methods (EUI-3.07)

All methods are additive Stencil `@Method()` declarations. No existing public props or event declarations are removed or renamed. Rebuild the library and framework wrappers before consuming these methods. All methods return promises; invoke them on a mounted, initialized custom element. The action methods return `Promise<void>`: resolution means the action handler completed (or was a no-op), not that the parent accepted a value or that an overlay has finished positioning/rendering.

## Method inventory

| Component | `setFocus()` | `clearValue()` | `open()` | `close()` | `validate()` |
| --- | --- | --- | --- | --- | --- |
| Input | ✓ | `''` | — | — | `Promise<ValidationResult>` |
| Textarea | ✓ | `''` | — | — | `Promise<ValidationResult>` |
| Dropdown | ✓ | `null` | Suggestions | Suggestions | — |
| Autocomplete (`eui-auto-complete`) | ✓ | `null` | Fetch current query | Suggestions / pending work | — |
| Chips | ✓ | `[]` | Suggestions | Both popups | — |
| Datepicker | ✓ | `null` | Calendar | Calendar | — |
| Color Picker | — | — | Color editor | Discard draft | — |

24 methods across seven components. The clear target column describes the value requested (or committed in self-managed mode), not the return value. Use `clearValue()` instead of `clear()` to avoid collision with the existing text controls' `clear` event. Use `setFocus()` instead of overriding the inherited DOM `focus()` method.

## Behavior

- `setFocus()` targets the inner native text control. It allows readonly, blocks canonical or native disabled states, and no-ops when the host/target is disconnected, the native target matches `:disabled`, or it is not yet rendered. It does not emit a value event. Normal browser focus events are unaffected.
- `clearValue()` is an explicit interaction-style request, not a silent assignment. Disabled/readonly or disconnected controls ignore it; hidden clear icons do not disable the method. Controlled controls emit the requested empty value and keep their accepted value until the parent writes it back. Self-managed controls commit locally. An already empty domain value does not emit a canonical event. Input/Textarea also emit their existing `clear` event with `null` when clearing nonempty text. No synthetic native input, change, or blur events are added. To make silent programmatic updates, continue using the applicable existing external value API.
- Dropdown/Autocomplete clear the query and close suggestions; managed controlled selections restore the accepted label when rejected. Datepicker closes the calendar and reconciles display; its `dateChanged` event still does not emit null. Legacy Dropdown/Datepicker clear UI behavior is retained; the new imperative operation always closes rather than toggles.
- Chips `clearValue()` clears the entire selection, not just its search query. It emits a fresh empty array when selection was nonempty, never mutates the consumer's collection, and closes both the suggestions and counter menu. Legacy `itemSelected` remains dormant.
- `open()` and `close()` are idempotent with respect to popup ownership. Open is ignored while disabled/readonly or disconnected; it does not force focus. Dropdown/Chips show available data, and an empty list does not create an overlay. Chips opens the suggestions list, not the counter menu. Close disposes existing resources even when locked, restores committed labels for managed scalar selectors and never emits a value change. Color Picker close discards its draft rather than confirming a color. Datepicker restores its original popup DOM placement.
- Autocomplete `open()` starts its existing suggestion fetch for the current query, including empty queries, if no list is open or request pending. The initial call awaits the fetch handler; repeated calls while pending are no-ops and do not join the pending promise. Closing invalidates late results but does not abort the consumer's HTTP request or force that promise to settle. An empty result keeps the overlay closed. External loading is independent.
- `validate()` (Input/Textarea only) re-evaluates the accepted value, reveals local feedback even in blur display mode, and returns a fresh `ValidationResult` including the effective error text, with the same external-error precedence as rendering. It does not synthesize blur or emit value notifications. Explicit validation is allowed even when disabled/readonly; this is not native HTML form validity and does not skip disabled fields. Custom validator exceptions propagate through the returned promise, as before rule evaluation is synchronous. Native form integration remains Phase 6 work.

## Native element usage after rebuild

```ts
const input = document.querySelector('eui-input');
if (input) {
    await input.setFocus();
    const result = await input.validate();
    if (!result.valid) console.log(result.message);
    // An explicit clear request, not a silent external write:
    await input.clearValue();
}

const dropdown = document.querySelector('eui-dropdown');
if (dropdown) {
    await dropdown.open();
    await dropdown.close();
}
```

Import the library's component declarations (and register its elements) as usual to get typed DOM methods. In Angular, use a view reference with `{ read: ElementRef }` and call the underlying custom element after view initialization; in React use a ref to the underlying element; in Vue use a mounted template ref and the native element (`$el` if the reference is a wrapper instance). Exact generated wrapper forwarding and ref typings need validation against a fresh build, not assumptions based on source decorators. Do not edit generated wrapper files. For lazy-loaded Stencil elements, wait for initialization (`componentOnReady()` when available) before invoking methods. Direct custom-element builds may not expose `componentOnReady()`.

## Deliberate boundaries

Snackbar already has an `open` property and parent-owned dismissal; Dialogue is content without an internal visibility contract. Do not add colliding methods or invent a new modal architecture. Checkbox's four states, numeric controls, navigation controls and Color Picker have no universal empty value. Use their existing value/event APIs instead of inventing a reset sentinel. No public `reset()`, `setValue()`, layout or observer methods are introduced. A generic focus/validation API for all controls awaits the accessibility/form work. The custom metadata manifest remains property-focused until the metadata phase; Stencil's own generated declarations and docs should expose the methods after compilation.

## Verification

The permanent source-fixture suite adds 25 tests (six focus cases, text clear/validation, scalar selection clears, popup idempotence and cleanup, async invalidation, collection ownership and date/color behavior). Some popup tests stub the rendering boundary; these are not compiled custom-element or framework integration tests. Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`; then compile all four showcases and test the methods through native element references. Confirm generated public method declarations, wrapper/ref behavior, native focus, actual popup placement/cleanup and controlled acceptance. No generated artifacts are shipped in this patch.
