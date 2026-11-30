# Interaction states | EUI v0.0.21

EUI-3.05 adds consistent interaction flags without removing properties or changing value ownership or event declarations. The flags default to false and can be changed at runtime. Use boolean DOM properties/framework bindings (or present/absent HTML attributes) for the canonical API.

## Component matrix

| Component | disabled | readonly | loading |
| --- | --- | --- | --- |
| Button | Blocks activation/submission | Not applicable | Spinner, blocks repeat activation |
| Input / Textarea | Native disabled; hide clear, step and password controls | Native readOnly; hide clear and step; password reveal permitted | Spinner; remains editable if not locked |
| Checkbox | Native disabled and no keyboard cycling | No cycling; focus remains available | Not applicable |
| Radio / Radio Group | Native disabled; group uses fieldset cascade | No user selection; focus remains available | Not applicable |
| Dropdown / Autocomplete | No query/selection/clear/popup; close active popup | Same edit restrictions; text remains readable | Spinner; query and selection remain available |
| Chips | No query, selection, removal or menu | No edits; counter menu can show selected labels without delete actions | Spinner; remains editable |
| Datepicker | No input, clear, calendar navigation or popup | No edits/calendar popup; text remains readable | Spinner; does not block interaction |
| Color Picker | No popup, confirm or clipboard action | No popup/color edits; confirmed-color copy remains available | Not applicable |
| Slider | No drag or pointer updates | No drag or pointer updates | Not applicable |
| Toggle / Tab / Stepper / Paginator | No user selection or navigation | No user value changes | Not applicable |

Display-only components do not need editable-value flags. Standalone Calendar, Tree, Breadcrumb, Side Nav, Dialogue and Snackbar have separate navigation, slot or dismissal contracts and remain for their component hardening tasks; no speculative API additions in this release.

## Precedence and compatibility

- Disabled takes precedence over readonly; either lock prevents modifications, even in controlled mode. Loading alone is not a lock except for Button.
- Existing `disabled` declarations retain their types/defaults. Other state flags are additive. No event payload or value ownership changes.
- Legacy `nativeAttrs.disabled` and `nativeAttrs.readonly` / `readOnly` use native attribute presence semantics: empty strings and string `'false'` represent presence; boolean false, null and undefined do not. Use actual booleans when binding canonical props. A true lock through either channel wins; a false value in the other channel cannot unlock it. Replace the `nativeAttrs` object to trigger reactive updates. The three state names are consumed rather than forwarded blindly; unrelated native attributes are retained. The canonical `loading` prop, not `nativeAttrs`, owns busy state.
- Loading is signalled with a spinner and native `aria-busy` where applicable. Autocomplete's internal `fetching` state is independent of externally controlled `loading`; finishing/canceling an internal fetch never overwrites the external flag.
- Locking Dropdown, Autocomplete, Chips, Datepicker and Color Picker closes active popup resources; managed selection labels are restored. Chips readonly counter can reopen for inspection. Slider releases active drag listeners. Autocomplete invalidates results but cannot abort consumer HTTP without a new callback contract. Re-enable does not reopen a closed popup or resume an obsolete request.
- A disabled Radio Group uses a native fieldset rather than mutating its children's own disabled props. Nested group events retain nearest-owner filtering. Readonly Radio prevents native activation keys/clicks.
- External value assignments still follow the existing ownership rules and remain silent. Flags do not reset accepted domain values or emit `valueChange`.
- Disabled style treatment is intentionally modest; comprehensive focus/keyboard, semantic roles, native form association and accessibility audits remain Phase 6. The native text readOnly guarantee applies to native text-editable input types. Other HTML input types and application-level fieldset integration require a dedicated form audit.

## Examples (Angular wrappers after rebuild)

```html
<eui-button [loading]="saving" [disabled]="!formValid">Save</eui-button>
<eui-input [value]="name" [readonly]="locked" [disabled]="blocked" />
<eui-auto-complete [fetchSuggestions]="search" [loading]="initializing" [disabled]="blocked" />
<eui-dropdown [data]="products" [value]="selection" [readonly]="locked" (valueChange)="selection = $event.detail" />
```

Angular strict template checking treats static `disabled="true"` as a string. Use `[disabled]="true"`, `[readonly]="true"`, `[loading]="true"` or boolean expressions instead. The v0.0.22 showcase hotfix updates existing Button examples in both Angular applications and the direct Web Component Paginator example. This does not change the core boolean types.

Native HTML: `<eui-input readonly value="Hello"></eui-input>`; use `el.disabled = true` / `el.disabled = false` for programmatic changes. The canonical tag for Autocomplete is `eui-auto-complete`.

## Validation

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. The new permanent source-fixture suite covers native props, stale callbacks, controlled value preservation, popup/drag cleanup, readonly removal protection and independent loading states. It is not a freshly compiled browser integration test. Verify the generated framework declarations and real browser interaction, especially Radio Group layout and native focus, compact loading/clear icons, and disabling during active asynchronous work.
