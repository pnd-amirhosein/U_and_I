# EUI-7.01 · Text and validation control hardening (v0.0.59)

Approved baseline: v0.0.58, Phase 6 closed. This release is the first of seven Component Hardening missions. Scope: standalone Input and Textarea and their shared text editing helper. Preserve all decorated APIs, theme tokens, CSS, form adapters and legacy event names. No new dependencies.

## Audit and decisions

| Edge case | Previous behavior | Corrected contract |
| --- | --- | --- |
| Native IME composition | Interim input was treated as an accepted edit; controlled reconciliation could erase the draft | Keep draft in the native field, emit canonical valueChange at composition end (or blur fallback), and reconcile with accepted value |
| External updates during composition | A late input could overwrite a parent write | A changed external accepted value, clear, reset, interaction lock or type change supersedes the draft |
| Deferred controlled reconciliation | A queued reconciliation could overwrite a newly started composition | Guard reconciliation by the composition revision and mounted host |
| Native number incomplete exponent/sign | Browser exposes empty value with badInput; mistaken for clear | Keep incomplete native edit while focused, preserve accepted value; restore on blur or explicit step/reset/clear |
| Native constraints | validate() reported only EUI custom/external rules | Return native validity and localized validationMessage when native field participates in validation and is not composing |
| Bare native boolean attributes | Empty required/multiple/autofocus attribute may be assigned to a native boolean property as a false string | Normalize to true by HTML presence, while explicit false/null/undefined override |
| Multiline CRLF/lone CR | Native textarea normalizes to LF while component comparison and validation could count CR characters | Use LF for native rendering, accepted-value comparison, validation and reset defaults; preserve parent-owned external prop |

## Composition and value ownership

Native `input`, `change`, composition and key events continue to bubble normally. The canonical `valueChange` is deferred for standalone fields during composition. The browser owns its temporary text; custom EUI validation evaluates accepted text rather than every intermediate draft. An unrelated render reads the live native draft instead of writing the previous accepted value. A final matching input following compositionend is ignored; normal beforeinput clears the trailing marker. Controlled mode emits a request once and restores the accepted value if the parent rejects it. A synchronous parent acceptance remains supported. Loading remains editable. Readonly and disabled still block user edits.

Compound selection editors marked `data-eui-form-editor` deliberately retain their current native query event contract. Their composition/search/key handling is planned for EUI-7.02, alongside async suggestion races. This avoids changing the behavior of Dropdown, Autocomplete, Chips and Datepicker without reviewing their entire selection lifecycle.

The native field is not replaced by a hidden form field. During a live IME draft, a direct programmatic FormData read can observe the browser's native draft rather than the accepted value; during incomplete numeric input, native badInput prevents a valid native submission. Consumers requiring accepted domain values mid-edit should read the component model or wait until the edit commits. The native form reconciliation before controlled valueChange listeners is retained. Native validity is not read during an active IME draft; local/external EUI validation still applies. OS-level IME event ordering, autofill and cross-browser behavior need further integration testing.

## Validation

`validate()` keeps existing custom/external message precedence (including intentional empty error messages). With no EUI error, it reads native `willValidate`, `validity.valid`, and `validationMessage` without firing `invalid`, calling `reportValidity()`, or turning native messages into sticky custom validity. The browser still owns native constraint presentation. Native length constraints have browser-defined semantics for programmatic versus user edits; custom length rules preserve their established JavaScript UTF-16 length contract. Custom callback exceptions are not silently swallowed. Existing numeric step arithmetic/clamping semantics and legacy Textarea numeric/password properties remain unchanged; native Textarea is still multiline text.

## Verification

Run `npm run test:tooling`, `npm run test:unit`, all four architecture gates and a fresh full build/package check. This adds 18 source regression groups. The compiled browser smoke harness includes standalone controlled composition and bare required validation checks; synthetic events verify wiring, not OS IME compatibility. Manual check: compose text with a native IME, reject/accept controlled updates, clear/reset and toggle readonly, try `12e` in number Input, validate required/email fields, paste multiline CRLF content and test existing Angular Forms and border-only focus. Existing selection, navigation, Calendar, overlays, theme and framework styles are untouched. See `docs/archive/OVERDRIVE-PHASE-6-REPORT.md` for Phase 7 roadmap.
