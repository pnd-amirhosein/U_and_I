# Property migration: v0.0.18

EUI-3.02 | Additive API naming and type standardization

The approved [API conventions](API-CONVENTIONS.md) define the target. This release adds equivalent names without replacing the existing APIs. The original API audit (repository history) is a historical snapshot.

## New names and precedence

| Component | New property | Existing property | Behavior |
| --- | --- | --- | --- |
| Radio Group | `orientation?: Orientation` | `alignment` | New orientation wins when present; defaults to legacy horizontal alignment. |
| Radio Group | `value?: string \| null` | `selected` | New value wins unless undefined; null clears selection, and an empty string is a valid radio value. |
| Tab | `value?: number` | `selectedTab` | New zero-based index wins, including zero; external value updates change the active tab. Legacy selectedTab remains initialization-only. |
| Stepper | `value?: number` | `currentStep` | New zero-based step index wins; steps.length denotes completion. Out-of-range values are clamped for display. Clicks remain requests through stepSelect. |
| Paginator | `value?: number` | `defaultCurrentPage` | New one-based page wins; existing integer normalization and page bounds are retained. |

New names are optional: omitted properties do not overwrite the old defaults. These names are also excluded from automatic native attribute forwarding. `orientation` and numeric/string `value` can be set using the corresponding HTML attribute, or bound as properties. To clear a Radio Group explicitly, assign JavaScript `null` to its value property; do not use the literal string `"null"` (which can be a radio's actual value). To return to the legacy path, assign `undefined` to the canonical property. Do not mix the two names in new code.

**Interim ownership (before EUI-3.04):** Tab, Paginator and Radio Group keep the existing mutable interaction model. An explicitly supplied canonical value updates when the user selects, and the original event still emits once per interaction. Paginator and Radio Group also maintain their existing legacy writes; Tab retains the initialization-only legacy property. External writes do not emit user-change notifications. Stepper remains externally driven. This is not yet a strict controlled/uncontrolled API. EUI-3.04 will define and test the ownership migration; do not assume the parent can veto changes merely by supplying a value in this release.

Legacy events remain `changed` (Radio Group, string), `itemSelected` (Tab, index), `stepSelect` (Stepper, index), and `currentPage` (Paginator, page number). The existing declared event types and decorators are unchanged. No new `valueChange` emitters in this release.

## Tab records

`TabData` accepts `title` and `icon` in addition to `Title` and `Icon`. A lowercase non-nullish value wins, even an empty string. Existing fields and `badgeCounter` remain supported. Existing arrays/objects are not rewritten.

```ts
const tabs = [
    { title: 'Overview', icon: 'home' },
    { Title: 'Legacy tab', Icon: 'archive', badgeCounter: '2' }
];
```

## Shared types

`ComponentSize` (`'sm' | 'md' | 'lg'`), `Orientation` (`'horizontal' | 'vertical'`) and `CheckboxValue` (`'null' | 'false' | 'partial' | 'true'`) now describe equivalent props. These are structural aliases, not new enums or changed allowed values. Existing inferred numeric/boolean props in Knob, Toggle, Radio and Tree have explicit annotations. Stencil regenerates declaration references; use the supported root type entry point after building. The metadata extractor expands shared literal union imports (including `Array<CheckboxValue>`) so the manifest still describes the actual allowed values instead of opaque alias names.

## Usage after rebuilding wrappers

Native Web Component example:

```html
<eui-stepper value="0"></eui-stepper>
<eui-paginator value="2" totalPages="10"></eui-paginator>
<eui-radio-group orientation="vertical" value="a">
  <eui-radio value="a">A</eui-radio>
  <eui-radio value="b">B</eui-radio>
</eui-radio-group>
```

For object data, use DOM properties or framework bindings, e.g. Angular `[data]="tabs"`, React `data={tabs}`, Vue `:data="tabs"`. Keep subscribing to the existing events until EUI-3.03. Do not manually edit generated wrappers. Rebuild and verify their declarations before adopting the new names.

## Deferred migrations

- Dropdown, Autocomplete, Chips, Datepicker and Color Picker need new domain-value ownership/selection contracts. Existing display text, draft color, date navigation and item data are not equivalent aliases; defer to EUI-3.04.
- Badge `color` mixes semantic variants and presentation modes; do not alias it blindly to `variant`. Feed/Tree required `Title` fields cannot be made optional without changing read-side types; `Title`/`Action`/`Children` migrations need a reviewed compatibility plan.
- Input/Textarea clear visibility is still `showClear && !noClearButton`; retain both legacy flags and defaults. Interaction state semantics belong to EUI-3.05. `styleValue`, `nativeAttrs` and all existing camelCase attribute aliases remain intact.
- No broad `any` to `unknown` narrowing of consumer-owned data, callbacks or event details. Those changes require typed consumer migration tests. Calendar navigation/selection and Side Nav sizing remain component-specific.

## Validation

Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`. Verify both legacy and canonical names, zero indices, null/empty radio values, external writes, disabled Tab/Paginator, Stepper completion, and mixed Tab data records in the real generated Angular, React, Vue and native integrations. New unit fixtures execute the source methods and JSX structure with mocked Stencil decorators; they do not prove generated wrapper or browser behavior.
