# Accessible selection controls (EUI-6.04)

Approved implementation target: v0.0.49, following v0.0.48. Dropdown, Autocomplete and Chips are editable comboboxes; their body-mounted suggestions are listboxes. The Chips counter is a separate disclosure, not a second combobox or a menu of application commands. No public component declarations, dependencies or token registries are changed.

## Keyboard contract

| Input | Effect |
| --- | --- |
| Arrow Down / Up, closed | Open suggestions and activate first / last option. For Autocomplete, preserve the requested direction until the current fetch completes. |
| Arrow Down / Up, open | Move one option, clamped to the ends, scrolling only the listbox. |
| Enter, active option | Invoke the existing selection handler once; single-select closes, Chips toggles its item and retains the suggestion list. |
| Escape, open or fetching | Dismiss, cancel pending work, restore managed display text for single-select controls. No domain change. |
| Tab / Shift+Tab | Dismiss and let normal browser focus movement continue. |
| Home, End, Left, Right, text editing, modified keys, IME composition | Preserve native editing behavior. Enter without an active option retains its native behavior. |

Disabled and readonly fields cannot open or commit suggestions. External loading does not itself lock the field. Pointer selection still invokes the same handler and preserves native input focus; scrollbar presses are not prevented. Outside click/focus, public close, controlled value updates, interaction locks and disconnection clear owned popup references and resource scopes.

## Semantic ownership

`SelectionNavigation` is private shared infrastructure. The native input, not the custom host or popup, owns `role=combobox`, `aria-autocomplete=list`, `aria-haspopup=listbox`, `aria-expanded`, `aria-controls` and `aria-activedescendant`. Component-managed relationship attributes take precedence over forwarded ones; consumers should use ordinary labels or `aria-label`/`aria-labelledby` for field names, not override the managed role or popup IDs. Existing host IDs, nativeAttrs.id and the Phase 6 label bridge are retained. Each popup has a stable per-instance ID, each rendered option has a unique ID within it and `role=option`, and Chips advertises `aria-multiselectable=true`. A listbox is not a normal Tab stop. Active and committed states are independent; active option styling uses the existing popup hover mixin. Single-selection markers are based on accepted domain identity rather than duplicated display labels (including legacy initial display text, which is not a committed item). Chips retains its existing deep-equality policy. No canonical or legacy event contracts change.

Autocomplete removes old suggestions as a new request begins. Its existing request scope invalidates superseded or dismissed requests, including Escape during fetching and Tab departure. Result replacements reset active references. A polite status region outside the input announces loading, no options and result count, using the nearest `lang` context (English or Persian). Fetch failures continue to be logged and produce no results. This does not introduce new loading APIs or automatic translations of consumer items.

## Selected Chips disclosure

The counter exposes its count and expanded state, with Enter/Space activation. Its detached group has a named removal action for every selected value, including pills clipped in the compact display. The inline pill crosses remain redundant pointer shortcuts (not additional Tab stops). Readonly permits inspection without removal; disabled removes the counter from sequential keyboard navigation. Open the group and focus its first action (or the group in readonly) only after the first successful overlay measurement and only if focus has not moved elsewhere. The shared positioner callback is lifetime guarded and fires once. After a removal, focus advances to the next surviving action, or to the counter/field when closing; controlled removals do not hide anything until the parent accepts the new array. Escape restores focus. Tab/Shift+Tab at the group boundary return through the trigger and continue normal page focus order. Moving focus away or clicking outside closes the group without trapping the user.

## Verification and limitations

- `scripts/tests/unit/selection-accessibility.test.mjs` exercises the actual source methods with a minimal DOM fixture: list/option identities and scrolling, single/multi selection, controlled rejection, async supersession and cancellation, ordinary editing keys and IME, localization, selected-item deletion and focus, and separate instance identities. The overlay-position test covers first accepted positioning and cancellation.
- Targeted Chromium fixtures use transpiled handwritten methods, real DOM events, the existing bundled Floating UI implementation and temporary CSS expansions. They do not replace freshly hydrated Stencil, full Sass compilation, cross-browser tests or physical assistive-technology testing.
- The body-mounted listbox relationship is intended for ordinary document Light DOM. Consumer-hosted Shadow DOM can require cross-tree ID-reference support and remains a compatibility review item. Names, dynamic consumer labels and true form association retain the limitations documented in `ACCESSIBLE-SEMANTICS.md`. Native form submission/reset/validity, Color Picker, Datepicker and navigation semantics are separate Phase 6 tasks. Contrast and reduced-motion review is also deferred.

Run `npm run test:unit`, `npm run verify:css`, `npm run verify:tokens`, `npm run verify:api` and the complete build in the installed project. Manually test keyboard navigation and selection in all three controls, asynchronous Autocomplete cancellation, repeated labels, Chips counter and removal focus, readonly/disabled states, both schemes and RTL. Use a screen reader to check name, expanded state, active options and announcements in the compiled showcases.
