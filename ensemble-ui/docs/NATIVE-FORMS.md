# Native form participation (EUI-6.07)

Version: 0.0.52. This release adds native HTML form support without replacing existing controlled-value contracts. Angular-specific forms integration is scheduled separately (EUI-6.08).

## Ownership

`eui-dropdown`, `eui-auto-complete`, `eui-chips`, `eui-datepicker`, `eui-checkbox`, `eui-radio-group`, `eui-slider`, `eui-toggle` and `eui-color-picker` use Stencil's `formAssociated: true` and `@AttachInternals()` with browser `ElementInternals`. Each accepts additive `name`, `form` (form ID) and `required` properties. A host name is authoritative; legacy `nativeAttrs.name` and `nativeAttrs.form` are supported when no explicit owner is set. Use `name`/`form` on the compound owner rather than its internal editor. The helper does not forward form-owned attributes or native text constraints to internal search fields. Their typing is not the selected domain value. Presentation-only controls are not successful form controls.

Input, Textarea and standalone Radio retain their native fields and attribute forwarding. Child Radios inside Radio Group do not independently submit; name the group. Standalone Radios with a common native name retain native grouping. Buttons preserve their existing native semantics.

## Serialization

| Control | Successful entry |
| --- | --- |
| Input / Textarea | Native field text |
| Dropdown / Autocomplete | Accepted selection; scalar string or JSON-serialized object |
| Chips | Repeated same-name entries in selected order; each item serialized separately |
| Datepicker | Accepted local civil date, `YYYY-MM-DD` |
| Checkbox | `true` only for fully checked; unchecked, null and partial omitted |
| Radio Group / standalone Radio | Accepted option value / checked native option |
| Slider | Normalized value (0–1) |
| Toggle | Selected zero-based index |
| Color Picker | Confirmed normalized hex color |

Null/undefined compound values have no entry; empty strings remain empty entries, but fail required selection. Falsy scalar selections (`0`, `false`) remain valid values. Unsupported or cyclic objects are omitted and set a custom constraint error, rather than silently submitting `[object Object]`. Disabled compound controls omit entries; readonly controls retain accepted values and do not enforce required validation. This is native form serialization, not a change to the domain payload of existing `valueChange` events. Applications choose their own server-side decoding rules for JSON and repeated entries.

```html
<form id="profile">
  <eui-input name="displayName" required></eui-input>
  <eui-dropdown name="country" required></eui-dropdown>
  <eui-chips name="tags"></eui-chips>
  <eui-datepicker name="birthDate"></eui-datepicker>
  <eui-checkbox name="consent" required></eui-checkbox>
  <button type="submit">Save</button>
  <button type="reset">Reset</button>
</form>
<eui-color-picker name="accent" form="profile"></eui-color-picker>
```

```js
const form = document.getElementById('profile');
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  console.log([...data.entries()]);
  console.log(data.getAll('tags'));
});
```

## Reset, disabled state and validation

Uncontrolled controls restore the initial accepted value captured during component loading, not an arbitrary later draft. Controlled controls retain the latest parent-accepted value; application-owned state must be reset by the application. Neither reset path emits synthetic user-originated change events. Native text and standalone Radio reconcile after the native reset action in a microtask, and respect canceled reset events. A disabled fieldset locks compound controls through the native callback and native text/radio fields through normal browser fieldset rules, including the first legend exemption. Property-based disabled state continues to use the established API rather than changing the approved property reflection contract. HTML boolean attributes should be present for true and absent for false.

Required compound selection uses `ElementInternals.setValidity`; native text validation uses native constraints and `setCustomValidity` for existing custom error states. An empty custom error message receives a nonempty native fallback. Native validation is evaluated independently of whether inline feedback is visible. Constraint validation anchors are set where an owned interactive element is available. The host can be targeted by external labels; existing label bridges recognize the associated custom host and retain owned-input focus and checkbox activation behavior.

## Verification

Source-level tests cover accepted versus draft values, domain serialization, repeated entries, required/disabled/readonly behavior, silent resets, native reset cancellation and fieldset rules, native text validation, and duplicate ownership protection. Existing source fixtures use mocked Stencil decorators and mocked internals; they do not prove generated custom-element behavior. A fresh Stencil build and actual native browser forms are essential release acceptance checks. Browser state restoration/autofill, Angular value accessors, cross-browser accessibility and screen-reader testing are not claimed here. Use a modern browser supporting form-associated custom elements; no polyfill is bundled.

Run the standard `verify:api`, `verify:css`, `verify:tokens`, `audit:accessibility`, `typecheck`, `test:tooling`, `test:unit`, `build` and `pack:check` commands. In a built consumer, verify submit, `FormData`, `getAll`, `checkValidity`, `reportValidity`, external `form` ownership, disabled fieldsets, reset cancellation, controlled rejection, label activation and RTL/theme regression. Do not treat generated outputs from the old build as new-release artifacts.
