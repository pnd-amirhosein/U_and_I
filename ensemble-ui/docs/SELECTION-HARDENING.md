# Selection control and async hardening (EUI-7.02)

Baseline: approved v0.0.59, including the user-reported Input TS6133 issue. Target v0.0.60.

## Input watcher hotfix

`@Watch('type') protected onTypeChanged()` retains numeric draft discard and composition cancellation. Stencil invokes the decorated watcher; TypeScript's noUnusedLocals does not recognize an otherwise unreferenced private method. Do not remove the watcher, disable noUnusedLocals or add it to the public decorated API.

## Search and lifetime contract

- Dropdown, Autocomplete and Chips use `TextComposition` for search work. Their nested Input opts into draft preservation via an internal `data-eui-search-editor` marker. Native events continue to bubble and child canonical events remain isolated. A composition closes old suggestions and invalidates outstanding work; no query search or keyboard selection occurs during the draft. The final composition searches once; the trailing equivalent input is ignored. Canceled sessions restore the current query. A new focus session recovers if the previous canceled composition did not produce an end event.
- Replacing Dropdown/Chips data or display field closes existing menus; accepted values are not cleared just because they are absent from a replacement dataset. Autocomplete provider or display-field replacement cancels outstanding results; new searches use the replacement provider. No automatic refetch or new debounce. Existing request scopes discard out-of-order success/rejection and late results after close/reset/lock/disconnect; this is logical cancellation, not transport cancellation of consumer promises.
- Only rows still owned by the current popup can commit a click; old rows from a rebuilt or removed popup cannot commit. Chips selected-menu removal also verifies row ownership and visibility.
- Data and result arrays are snapshotted. Null/undefined and holes are excluded, repeated primitive/reference options collapse, distinct objects with the same label remain distinct. Non-array input becomes empty. Falsy values (0, false, empty string) remain valid options. Search matches displayed labels and configured nested fields, including fields beyond the label cap. Bad getters or coercion are contained per record, with a generic fallback label if necessary. Direct Autocomplete display-field behavior remains unchanged.
- Chips compares arrays/plain records structurally, with cycle protection; Dates compare by time, other objects by identity. This prevents conflating unrelated Dates, Maps and arrays with empty records. Explicit externally provided arrays remain authoritative (including duplicates); user toggles do not introduce structural duplicates, and removal clears matching entries. Selection identity for Dropdown/Autocomplete is unchanged. No new public identity key or data mutation observer.

## Compatibility and validation

No CSS, token, public decorated API or dependency changes. Native form serialization and Angular adapters are unchanged. Existing source fixtures plus 15 new groups cover native event wiring, cancellation, stale rows, invalid results, provider replacement, malformed arrays, label search, cycle-safe equality, Input watcher and nested draft ownership. The compiled browser harness adds synthetic IME checks for all three selection controls; run after a fresh build. Actual operating-system IME and full compiled Stencil integration still need consumer validation. In-place mutation of an array is not observed; provide a replacement array when updating data. Datepicker and Color Picker editors remain outside this search-specific change.

Run all four architecture gates, tooling and unit tests, `npm run typecheck`, `npm run build`, `npm run pack:check`, and `npm run test:browser:a11y` after installing the supported browser if necessary.
