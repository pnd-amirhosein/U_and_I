# Ensemble UI API conventions

EUI-3.01–3.08 | Approved by maintainer at v0.0.17 | Final Phase 3 review at v0.0.25

This document defines the public API standard for new components and future migrations. Some target conventions are intentionally not implemented for all existing components; the versioned migration guides specify actual behavior and exceptions. See [the historical source API audit](API-AUDIT.md) for v0.0.16 and [the final Phase 3 compatibility review](API-MIGRATION-0.0.25.md) for the current inventory, compatibility policy and release gate.

## 1. Principles

- Stencil source is authoritative; generate Angular, React and Vue wrappers. Never edit generated output to fix a core contract.
- Similar responsibilities should have similar names, types and behavior. Do not force identical APIs onto unrelated components.
- Prefer native HTML behavior where appropriate, focused shared helpers, explicit types and straightforward component implementations.
- Keep component state, styling, public contracts and framework integration separate. Avoid a universal base class or public API added only for symmetry.
- Preserve existing names, defaults, event details, slots and import paths until their migration is approved.

## 2. Naming and attributes (EUI-3.02)

| Responsibility | Target convention |
| --- | --- |
| Element name | `eui-` prefix with kebab-case; retain existing tags (including `eui-auto-complete` and `eui-progressbar`) |
| JS/TS property, method and data member | camelCase; PascalCase for exported types |
| HTML attributes for new primitive props | kebab-case, with exact mapping documented; no silent change to existing explicit attribute aliases |
| Size | `size: 'sm' \| 'md' \| 'lg'` where those sizes make sense; use `compact` for density, not a second unrelated size scale |
| Semantic appearance | `variant` for intent (primary, danger, success, warning, neutral, info where applicable) |
| Presentation | `mode` for rendering treatment; `type` for native control type or a genuine content kind (e.g. Icon style) |
| Layout | `orientation: 'horizontal' \| 'vertical'`; `direction` for LTR/RTL when required |
| Content | default slot for primary content, kebab-case named slots; preserve existing slots |
| Native escape hatches | retain `nativeAttrs` and `styleValue`; document target element and precedence per component |

Use explicit property types, meaningful defaults and JSDoc for units, nullability and constraints. Use properties/bindings, not string attributes, for objects, arrays, callbacks, RegExp and Date. Avoid introducing stringified JSON prop contracts. Keep library-defined record fields camelCase for new interfaces; existing `Title`, `Icon`, `Children`, `Action` fields require compatibility aliases or an approved migration. Do not rename keys in consumer-owned selection records.

`nativeAttrs` remains an escape hatch, not a substitute for core interaction props. Future migration must define a forwarding allow/exclusion policy, prevent duplicated IDs and ensure forwarded attributes cannot bypass disabled/readonly behavior. Preserve current precedence until reviewed. Do not claim ARIA or native form support solely because attributes are forwarded.

Normal HTML `style` belongs to the custom-element host, including layout and inherited custom properties. It must not be copied as a raw CSS string into rendered Stencil VDOM. Use `styleValue` for declaration text on the component's documented internal target. Explicit `nativeAttrs` remains a separate escape hatch with component-specific precedence; raw CSS strings in `nativeAttrs.style` are not a universally verified contract.

Use `unknown` for arbitrary input internally, narrow before reading and preserve original objects in selection events. Export named public types through supported package entry points when implemented. Narrowing public `any` to `unknown` can break TypeScript consumers; review examples and declarations before changing it. Do not advertise generic component type inference unless every supported wrapper actually supports it.

## 3. Value contracts (EUI-3.02 / 3.04)

`value` represents the domain value, not its formatted label. `defaultValue` initializes an uncontrolled value only once. A proposed controlled API is explicit: when `value` is provided the application owns it; when absent (`undefined`) the component owns state initialized from `defaultValue`. No automatic mode switching after initialization; document precedence and test both modes. Keep existing mutable prop behavior as a legacy contract until each component's migration is approved. A proposed controlled component may show an optimistic draft during editing only if documented and reconciled with the next external value. Do not rely on truthiness to determine ownership or emptiness.

| Category | Proposed value / clearing behavior |
| --- | --- |
| Input / Textarea | string, including numeric input text; clear to `''`; parse to number at the application boundary when needed |
| Checkbox | existing `'null' \| 'false' \| 'partial' \| 'true'` string union; preserve configurable state cycling; do not convert to boolean |
| Radio | item `value` identifies choice; `checked` is its boolean selected state; group value is the selected string or null when empty |
| Dropdown / Autocomplete | selected item (consumer data); null for no selection; query/display label is distinct state |
| Chips | selected item array; clear to `[]`; publish a fresh array on selection changes, never mutate consumer arrays |
| Slider / Progressbar | finite ratio 0–1 (not 0–100); Progressbar is display-only |
| Knob | finite numeric value in its min/max range; display-only in current API |
| Toggle / Tab | zero-based selected index, not item label |
| Stepper | zero-based step index; preserve completed-state sentinel equal to step count until documented otherwise |
| Paginator | one-based integer page; minimum one under current total-page policy |
| Datepicker | Date or null for no date; keep display formatting separate; no ISO/timezone conversion without a defined calendar contract |
| Calendar | navigation date and selected date are different concepts; preserve view-specific events; clarify current public date semantics before migration |
| Color Picker | confirmed hex string, with draft color distinct from committed value; preserve confirm/cancel semantics |

Null is proposed for empty scalar selection, but an item that itself is null cannot simultaneously represent a distinct selection; document the allowed selection domain and reserve a sentinel only after approval. Preserve `0`, `false` and empty-string items. Use immutable array updates; define equality explicitly and preserve current `deepEqual` behavior until separately reviewed.

External assignments, initialization and internal reconciliation must not generate user-change notifications. Reset and clear need explicit documented behavior; do not use initialization as an implicit reset. Tests must cover unchanged values, invalid ranges, external changes, falsy values, initial defaults, and controlled parent acceptance/rejection.

## 4. Events (EUI-3.03)

The proposed standard for value-bearing interactive controls is `valueChange`, emitted as a Stencil `CustomEvent<T>` whose `detail` is the domain value, not a browser event or a `{ value }` envelope. Keep camelCase event spelling consistent with existing Checkbox and Stencil wrappers. DOM listeners use exact event names; framework wrapper binding names and payload access must be checked against generated output. Explicitly use `{ bubbles: true, composed: true, cancelable: false }` for new notification events; use cancelable events only for documented vetoable actions with a checked cancellation result.

```ts
// Proposed contract, not an existing API change.
@Event({ bubbles: true, composed: true, cancelable: false })
valueChange!: EventEmitter<string>;
```

- Notify on user-originated effective value changes, including clear and step operations; for typing/dragging notify as the value changes. A separate commit event is justified only by a real requirement. Color Picker should notify on confirmation, not discarded drafts.
- For a controlled component, the event requests the next value; the parent decides whether to apply it. For uncontrolled components update internal state before notification. Do not echo parent writes back as new events.
- Action/notification events (`itemClick`, `primaryClick`, `dismissing`, date/view navigation) are not necessarily value changes. Preserve their meaning; new payload-less notifications use `void`.
- Native input/change/focus/blur/keyboard/click events must retain their normal browser meaning. Avoid synthetic duplicates or wrapping native events in same-named custom events in new contracts. Keep existing legacy events and timing until their migration is explicitly approved. Test propagation through composed controls and detached overlays; a child event must not masquerade as the parent's own domain event. Do not globally stop native propagation merely to avoid conflicts.
- Additive event migration: new event and legacy event may both fire once per documented interaction; preserve each legacy payload and timing. Document subscribing to one contract rather than both. Do not blindly re-emit legacy events that previously never fired (notably Chips). Do not change existing `change` listeners to a different detail type in place.

See [v0.0.19 event migration](API-MIGRATION-0.0.19.md) for event contracts and [v0.0.20 value ownership migration](API-MIGRATION-0.0.20.md) for implemented ownership rules. For existing mutable controls, strict controlled mode is explicitly opted into with `valueMode="controlled"`; preserve legacy mutable bindings by default. For newly introduced selection-domain props, infer ownership at initial load from `value !== undefined`. `defaultSelection` is used where a legacy text `defaultValue` already exists.

## 5. Interaction states (EUI-3.05)

- `disabled` blocks user value changes and activation, popup opening, clear/step actions and keyboard interaction; cancel active drag/fetch/popup work as appropriate. Native disabled semantics take precedence over attribute escape hatches. Programmatic updates remain allowed and silent.
- `readonly` permits reading, focus, selection and copying where appropriate, but blocks user modification. Only expose on controls for which it has a clear meaning.
- `loading` signals pending work, with documented interaction policy. For asynchronous search, keep typing available and disregard obsolete results; a pending submit may block repeated activation. Do not assume loading always equals disabled.
- Use real semantic attributes and accessible names; define focus treatment and ARIA by component. Full form participation, labels, keyboard behavior and WCAG evaluation are Phase 6 work, not claimed by adding flags.

See [v0.0.21 interaction state migration](API-MIGRATION-0.0.21.md) for the implemented component matrix and precedence rules. A true canonical or legacy native lock cannot be overridden by a false value in the other channel. State changes never constitute domain value changes.

## 6. Validation (EUI-3.06)

Input and Textarea retain `Validation` (`required`, `minLength`, `maxLength`, `pattern`, synchronous `custom`) and `Alert`. `evaluateTextValidation()` converts the existing `validateText()` result to a discriminated `ValidationResult`; never write results into consumer-owned props. Evaluate initial and accepted values, clear/step actions and replacement rule objects. `invalid` forces an external error without overriding local failures when false. `errorMessage` overrides displayed error text; `validationDisplay="blur"` delays local feedback until the first enabled blur, then updates live. External errors remain immediate. Validation changes do not emit value events. Preserve the existing native blur and legacy event contracts. See [v0.0.23 migration](API-MIGRATION-0.0.23.md). Domain validation for selection controls, native validity, accessible error associations and form adapters remain Phase 6 work; asynchronous validation is application-owned.

## 7. Methods (EUI-3.07)

Use `@Method()` with explicit Promise return types, and only expose consumer-facing operations. v0.0.24 adds 24 methods across seven components. `setFocus()` avoids the native `HTMLElement.focus()` collision; `clearValue()` avoids the existing `clear` event collision. Clear is an interaction-style request respecting locks and controlled ownership, not a silent assignment. `open()` is idempotent and guarded; `close()` releases resources regardless of locks and never commits a draft. `validate()` returns effective `ValidationResult` and reveals feedback without synthetic blur. Document applicability, no-op behavior, async completion and event effects. Avoid exposing implementation internals or adding methods which collide with public properties (e.g. Snackbar `open`). See [v0.0.24 method migration](API-MIGRATION-0.0.24.md). Verify real custom-element and wrapper calls after rebuilding.

## 8. Compatibility and release gates (EUI-3.08)

Apply compatibility rules throughout Phase 3, not only in its last task. Add aliases only for equivalent contracts; define precedence when both names are set (canonical explicitly supplied value wins; legacy defaults must not override it). Preserve old attribute aliases, payload shapes, data fields, import paths and default behavior. Type narrowing, value ownership, event timing, newly emitted events, disabled semantics and default changes all count as potential compatibility changes even in 0.x. Deprecation means documented alternative, examples, and removal only in a separately approved breaking release. Maintain migration notes per version. Do not silently drop aliases or use console warnings on every render.

For every runtime migration: run `npm run verify:api` and review the candidate snapshot against the approved baseline; update the API audit/migration notes, add focused behavior tests, run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`, compare freshly generated declarations and wrapper output, and verify all affected framework showcases. Include negative tests and actual public event observations, not just syntax or helper tests. Clearly label checks blocked in the implementation environment. Maintainer approval is the final gate. The source compatibility test runs automatically in `test:unit` and therefore in `build`. The gate is conservative: signature changes (including equivalent type rewrites or printer differences) require review, not automatic acceptance. Never regenerate the baseline just to silence a failure. Additions must be captured in an explicitly reviewed baseline update for each release. Runtime behavior, native/legacy event payloads, generated declarations, shared types outside the inventoried helper files and framework bindings still need separate tests.

## 9. Approval points

Maintainer approved the proposed value/event model (including controlled vs existing mutable behavior), null selection policy, naming/alias policy and native event separation. If a component cannot adopt a convention compatibly, retain its existing API and document a migration plan. EUI-3.01 itself changed no component behavior. See [v0.0.18 property migration](API-MIGRATION-0.0.18.md) for implemented contracts and temporary legacy-compatible value ownership.
