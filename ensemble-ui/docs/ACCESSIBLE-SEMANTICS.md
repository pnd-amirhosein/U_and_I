# Accessible names and semantic ownership (EUI-6.02)

Released in v0.0.46. Builds on the v0.0.45 audit (A01–A04 and the passive value portion of A16). This is a targeted semantic improvement, not a WCAG conformance claim. No new public properties, events, methods, tokens or dependencies.

## Text fields and composed selectors

Input and Textarea retain their custom host IDs. Their native field receives a stable generated `eui-a11y-field-*` ID, or a distinct, available `nativeAttrs.id`. A requested ID already owned by another node (including the host) falls back to the generated ID. IDs are local to the current DOM tree; reserve the `eui-a11y-*` prefix for the library. IDs are stable for the instance, not guaranteed stable across reload/SSR. Existing `nativeAttrs` precedence for placeholder, ARIA and other non-owned native attributes remains. The previously omitted `placeholder` prop is now rendered. A placeholder is not a substitute for an accessible label.

```html
<label for="customer">Customer name</label>
<eui-input id="customer" placeholder="Full name"></eui-input>
```

The label bridge discovers explicit labels targeting the host ID in the same root after render, supplies `aria-labelledby` on the actual native field, and focuses that field when the external label is clicked. Existing label IDs are retained; labels without IDs receive a stable generated ID. Consumer `aria-label`/`aria-labelledby` takes precedence over this fallback. Direct native labels also work; for a genuine native `label.control` association, set a distinct native ID through the existing property:

```js
const field = document.querySelector('eui-input');
field.nativeAttrs = { id: 'customer-native', 'aria-describedby': 'customer-hint' };
```

```html
<label for="customer-native">Customer name</label>
<eui-input id="customer"></eui-input>
<p id="customer-hint">Use your legal name.</p>
```

Dropdown, Autocomplete (`eui-auto-complete`), Chips and Datepicker no longer copy the outer ID onto their nested EUI Input. A distinct explicit `nativeAttrs.id` is passed to the actual Input through its property. The label bridge recognizes the owning composite and its nested field, so labels referring to the outer host work without a duplicate DOM ID. Other existing forwarding behavior and query/domain value separation are unchanged.

The bridge is not a form-associated custom element: `label.control` remains null for `for` referencing the non-labelable host. It does not change FormData, validity, reset, disabled-fieldset behavior or serialization. Those contracts belong to EUI-6.07. Wrapping labels containing the native field retain native behavior. Bridged clicks ignore nested interactive content and already-native labels. Label discovery is render/reconnect driven (not a document-wide mutation observer); labels inserted/replaced after render are discovered at the next component render or reconnect. Host attributes not previously reactive remain subject to the existing forwarding lifecycle. Generated label IDs are retained, so other references to them remain valid. Explicitly duplicated consumer host IDs are not repaired. Other component families' generic ID/attribute forwarding will be reviewed during their dedicated missions.

## Feedback and icon actions

Visible nonempty success/error messages get a stable ID appended to the native field's `aria-describedby`; existing IDREFs are preserved and deduplicated. Empty suppressed error messages do not leave dangling IDs. Existing invalid/busy precedence, external `aria-invalid`, value ownership, validation timing and event contracts remain. No automatic live-region policy or native `setCustomValidity` bridge is introduced; those require a separate announcement/form design.

Clear, show/hide password and increment/decrement actions retain the existing EUI Icon markup and dimensions. They now expose role=button, a single default tab stop, a localized accessible name, Enter/Space activation (prevent default; ignore repeated keydowns) and a scoped visible outline. English defaults and Persian names follow the nearest `lang=fa`/`fa-*` context at render; `dir=rtl` alone is not a language setting. Password artwork retains one stable key as the label changes. Clearing from the focused clear action returns focus to the native field; public clearValue() does not change focus. Existing disabled/readonly guards still apply. The native-button refactor and broader focus/fieldset review remain in 6.03/6.07. Textarea's pre-existing type property behavior is unchanged.

Icon no longer forwards host IDs, role, tabindex or ARIA attributes into a second wrapper. For a host with role=button, role=img or aria-hidden=true, the internal artwork is hidden from the accessibility tree and explicit conflicting wrapper semantics are filtered. Explicit nativeAttrs on other icons remain available. Standalone meaningful artwork should have a name and `role="img"`; decorative icons should use `aria-hidden="true"`. Do not hide icon-only interactive hosts. Validation artwork and Checkbox's checkmark are explicitly decorative. This is not a blanket hidden-by-default rule for all icons.

## Checkbox (Shadow DOM)

The existing focusable `label[role=checkbox]` owns naming and checked state. Forwarded ARIA naming/description attributes now reach this role rather than the hidden native input. The input is explicitly aria-hidden and tabindex=-1; checked/partial mapping, keyboard activation, disabled/readonly guards and four-state value cycles are unchanged. The shadow label bridge supports external `for` labels and external IDREFs. Where supported, reflected element references (`ariaLabelledByElements`, `ariaDescribedByElements`) resolve cross-root names/descriptions. Older engines fall back to text from resolved nodes; this cannot reproduce all accessible-name algorithms, and content updates are render/reconnect driven. Existing explicit names override implicit external-label fallback. External label activation focuses the role and cycles once when unlocked. Explicit host tabindex/role overrides can still create conflicting semantics; use the supported nativeAttrs escape hatch carefully. Full shadow form association remains deferred.

## Passive values

Progressbar exposes role=progressbar on the host and a 0–100 value matching the clamped 0–1 fill. Knob exposes role=meter with its valid min/max and clamped ratio-derived current value; invalid ranges use 0–100/0 for semantic safety. Percentage mode adds valuetext unless provided. Default names are Progress and Value (Persian in a Persian language scope); consumers should provide context-specific aria-label/aria-labelledby. Artwork is not a second range widget. No keyboard editing, animation, geometry or public value change is introduced. Knob's existing raw displayed value is unchanged even if an out-of-range value is clamped semantically.

## Verification and limits

`npm run test:unit` includes 12 new source/bridge regression groups, covering stable IDs, collision fallback, placeholders, error IDREFs, named keyboard actions, composed fields, Checkbox, passive ranges, Icon ownership, bridge cleanup and cross-shadow reference fallback. Existing CSS/API/token gates continue to pass without baseline regeneration. Chromium source-derived DOM fixtures exercise the actual transpiled render/bridge/handler methods and accessibility tree; they are not hydrated Stencil components or assistive technology testing. Validate the compiled library with the examples above, Tab/Shift+Tab/Enter/Space, multiple instances, external labels, error suppression, explicit native IDs, Persian lang, readonly/disabled states and both schemes. No live announcement, complete keyboard navigation, form participation, or WCAG claim is made. Continue with 6.03 for basic focus/keyboard, 6.04 for selection controls, and 6.07 for native forms.
