# EUI v0.0.25: Phase 3 final API and compatibility review

EUI-3.08 | Comparison of approved v0.0.16 and v0.0.24 handwritten source. v0.0.25 changes documentation, tooling and version only. The original audit (repository history) is preserved as the historical record.

## Declaration audit

| Contract | Phase 3 baseline | Final | Removed |
| --- | ---: | ---: | ---: |
| Registered tags (including calendar building blocks) | 39 | 39 | 0 |
| Decorated props | 234 | 308 | 0 |
| Decorated events | 36 | 49 | 0 |
| Decorated methods | 0 | 24 | 0 |
| Distinct literal slot entries per component, summed | 14 | 14 | 0 |
| Distinct explicit CustomEvent names per component, summed | 3 | 3 | 0 |
| Shared exported type/interface/enum declarations in helpers/types.ts and enums.ts | 17 | 23 | 0 |
| Package export keys | 14 | 14 | 0 |

All original property names, defaults, decorator options and event declarations are retained. The source comparison reports 18 deliberately changed property declarations from v0.0.18: four size annotations (`Button`, `Checkbox`, `Progressbar`, `Slider`), four orientation/alignment annotations (`Card`, `Radio Group`, `Stat`, `Stepper`), two Checkbox value/state annotations, and eight explicit number/boolean annotations (`Knob.max/min/value`, `Radio.checked/disabled`, `Toggle.disabled/value`, `Tree.collapse`). The literal unions are equivalent and primitive initializers are unchanged. `TabData` gains optional `title` and `icon`; original `Title` and `Icon` were already optional. No original shared record fields are removed. `ComponentSize`, `Orientation`, `CheckboxValue`, `ValueMode`, `ValidationResult` and `ValidationDisplay` are six additional helper types. This does not claim that every helper type has a named public root export. All original package export keys and their targets/condition order are unchanged.

This is a declaration comparison, **not** a guarantee of identical behavior or generated TypeScript assignability. The 74 new properties, 13 new events and 24 methods affect integration surfaces. New props can intercept previously forwarded native attributes (see Angular hotfix); compatibility must include actual consumer builds and behavior tests.

## Current source inventory

| Tag | Props (old → new) | Events (old → new) | Methods (new) |
| --- | ---: | ---: | ---: |
| `eui-auto-complete` | 5 → 10 | 1 → 2 | 4 |
| `eui-badge` | 4 → 4 | 0 → 0 | 0 |
| `eui-breadcrumb` | 3 → 3 | 1 → 1 | 0 |
| `eui-button` | 5 → 7 | 0 → 0 | 0 |
| `eui-calendar` | 7 → 7 | 0 → 0 | 0 |
| `eui-calendar-header` | 5 → 5 | 2 → 2 | 0 |
| `eui-calendar-navigator` | 5 → 5 | 1 → 1 | 0 |
| `eui-card` | 5 → 5 | 0 → 0 | 0 |
| `eui-checkbox` | 6 → 10 | 1 → 1 | 0 |
| `eui-chips` | 6 → 11 | 1 → 2 | 4 |
| `eui-color-picker` | 3 → 7 | 1 → 2 | 2 |
| `eui-datepicker` | 8 → 13 | 1 → 2 | 4 |
| `eui-day-view` | 10 → 10 | 1 → 1 | 0 |
| `eui-decade-card` | 7 → 7 | 1 → 1 | 0 |
| `eui-dialogue` | 4 → 4 | 0 → 0 | 0 |
| `eui-dropdown` | 9 → 14 | 1 → 2 | 4 |
| `eui-empty-state` | 5 → 5 | 2 → 2 | 0 |
| `eui-feed` | 4 → 4 | 0 → 0 | 0 |
| `eui-icon` | 4 → 4 | 0 → 0 | 0 |
| `eui-input` | 14 → 22 | 5 → 6 | 3 |
| `eui-knob` | 6 → 6 | 0 → 0 | 0 |
| `eui-month-card` | 8 → 9 | 1 → 1 | 0 |
| `eui-month-view` | 8 → 8 | 1 → 1 | 0 |
| `eui-paginator` | 5 → 9 | 1 → 2 | 0 |
| `eui-progressbar` | 4 → 4 | 0 → 0 | 0 |
| `eui-radio` | 5 → 6 | 1 → 1 | 0 |
| `eui-radio-group` | 5 → 11 | 1 → 2 | 0 |
| `eui-side-nav` | 5 → 5 | 0 → 0 | 0 |
| `eui-slider` | 4 → 8 | 1 → 2 | 0 |
| `eui-snackbar` | 9 → 9 | 1 → 1 | 0 |
| `eui-stat` | 4 → 4 | 0 → 0 | 0 |
| `eui-stepper` | 5 → 10 | 1 → 2 | 0 |
| `eui-tab` | 6 → 10 | 1 → 2 | 0 |
| `eui-textarea` | 13 → 21 | 5 → 6 | 3 |
| `eui-toggle` | 5 → 8 | 1 → 2 | 0 |
| `eui-tree` | 4 → 4 | 0 → 0 | 0 |
| `eui-week-view` | 9 → 9 | 1 → 1 | 0 |
| `eui-year` | 4 → 4 | 0 → 0 | 0 |
| `eui-year-card` | 6 → 6 | 1 → 1 | 0 |

## Migration quick reference

| Existing pattern | Recommended new pattern | Compatibility rule |
| --- | --- | --- |
| Radio Group `alignment` / `selected` | `orientation` / `value` | Canonical value wins when defined, including null and empty string. |
| Tab `selectedTab` | `value` | Zero-based; new value supports external updates. Legacy selectedTab initialization behavior retained. |
| Stepper `currentStep` | `value` | Zero-based; completion sentinel = step count. Request-only unless self-managed mode selected. |
| Paginator `defaultCurrentPage` | `value` | One-based page, retain bounds. |
| TabData `Title` / `Icon` | `title` / `icon` | Lowercase non-nullish fields win; old optional fields retained. |
| `change`, `changed`, `valueChanged`, `itemSelected`, `stepSelect`, `currentPage`, `dateChanged` | `valueChange` where it describes a domain value | Keep legacy event spelling and payload; subscribe to one contract for the same action. Chips' legacy itemSelected remains dormant. |
| Existing mutable `value` | `valueMode="controlled"` + accepted `value` + `valueChange` handler | Strict ownership is opt-in for existing mutable controls. One-time defaultValue is not a live reset. |
| Dropdown / Datepicker string `defaultValue` | `defaultSelection` for domain default; `value` for controlled selection | Legacy display-text meaning is retained. |
| Autocomplete / Chips / Color Picker | `value` or `defaultValue` | Initial defined value selects controlled ownership; undefined selects local ownership. Remount to switch. |
| Native boolean attribute string in Angular wrapper | `[disabled]="true"` (also readonly/loading/invalid as appropriate) | Typed wrapper inputs require booleans. Native HTML presence syntax is separate. |
| Custom callback overwriting alert | `validation` + `invalid` + `errorMessage` | Initial rules evaluated; use validationDisplay="blur" for deferred local feedback. |
| Imperative interaction via internal DOM | `setFocus()`, `clearValue()`, `open()`, `close()`, `validate()` where available | Asynchronous methods respect locks and ownership; close always releases resources. |

The full contracts are documented in the version-specific guides: [properties](API-MIGRATION-0.0.18.md), [events](API-MIGRATION-0.0.19.md), [ownership](API-MIGRATION-0.0.20.md), [interaction states and Angular binding hotfix](API-MIGRATION-0.0.21.md), [validation](API-MIGRATION-0.0.23.md), [methods](API-MIGRATION-0.0.24.md). Later guides supersede earlier transitional descriptions.

Example after fresh wrapper generation, with the parent explicitly accepting selection requests (initialize selectedProduct to null, not undefined):

```html
<eui-dropdown [data]="products" displayField="title"
              [value]="selectedProduct"
              (valueChange)="onProductChange($event.detail)">
</eui-dropdown>
<eui-input [valueMode]="'controlled'" [value]="name"
           (valueChange)="name = $event.detail"
           [disabled]="saving" validationDisplay="blur">
</eui-input>
```

Use a typed application handler to narrow arbitrary `unknown` selections. Raw DOM listeners use exact `valueChange` casing and `event.detail`; framework-generated binding names and ref signatures must be checked after compilation.

## Behavior changes and known exceptions

- Phase 3 is additive at the declaration level, not a promise of bug-for-bug compatibility. Clear operations, Color Picker draft restoration, managed adjacent-month date selection, duplicate canonical event suppression and interaction restrictions intentionally change behavior. Private child canonical events stop at their boundary during bubbling, not capture.
- Checkbox retains four string states (`'null'` is not JavaScript null), its original event settings and timing. Scalar selection reserves null for empty; 0, false and empty string remain valid. Chips uses fresh shallow arrays, retains item identity and existing deep equality. Slider/Progressbar use 0–1; Knob is display-only, with min/max units.
- Existing self-managed mutable controls accept external assignments as a compatibility exception. New selection-domain controls infer ownership once; initialize controlled scalar selection with null, Chips with [], Color Picker with a valid hex string. Uncontrolled new value props are not getters for internal state.
- Disabled takes precedence; readonly inspection and copying remain available where documented. Loading blocks Button activation but not search typing. Legacy native flags have presence semantics. Autocomplete invalidates late results but does not abort application HTTP.
- Local validation now evaluates initial accepted values and preserves consumer alert configuration. External invalid state is additive. Validation methods reveal feedback without a synthetic blur. Native form validity, error associations and Angular form adapters are not implemented by these contracts.
- Keep native `focus`, legacy `clear` event, Snackbar `open` prop and Dialogue application visibility distinct from public methods. Method resolution does not promise a rendered/positioned overlay or acceptance of a controlled request.
- Feed/Tree legacy record casing, Badge variant/color semantics, Calendar navigation APIs, broader native attribute forwarding, full metadata extraction, keyboard/accessibility and forms remain deferred. No blanket public `any` narrowing, alias removals or forced Shadow DOM migration.

## Permanent compatibility policy

1. Prefer additive changes; keep old tags, explicit attribute names, declared defaults, event options/payloads, slots and package entry paths. Deprecate only with a documented equivalent, precedence and migration example. Do not remove deprecated names without an explicitly approved breaking release, even before 1.0.
2. Distinguish declaration changes from runtime behavior changes. Type narrowing, changed defaults, additional emitted events and new prop/native attribute conflicts require review. New event contracts need interaction and programmatic-write tests; avoid duplicate side effects from dual subscriptions.
3. Run `npm run verify:api` before changes and after implementation. The checked-in `scripts/validation/api-baseline.json` records approved v0.0.24 source contracts (unchanged in v0.0.25): decorated member signatures including defaults/options, literal slot names, explicit CustomEvent names, shared types from the two helper files, root package entry fields and export targets/condition order. The compatibility test is part of `test:unit` and thus the build gate. It permits new tags/members/types/exports and rejects changes or removals of existing protected entries. It excludes method bodies so internal changes do not force signature approval.
4. Review every baseline modification in the patch. Generate a candidate with `node scripts/validation/verify-api.mjs --snapshot > api-candidate.json`, compare it to `scripts/validation/api-baseline.json`, document the reasons and explicitly update the approved baseline for each release, including additions. Never regenerate to bypass failures. Remove the temporary candidate. The snapshot is source-only internal tooling and not published.
5. The comparison is intentionally conservative, not a TypeScript assignability checker: equivalent type rewrites, quote/format differences from the TypeScript printer, or expanded interfaces may require review. It does not resolve imported type aliases, infer runtime types, enumerate dynamic events/slots, inspect all possible referenced types, check event emission timing or verify generated wrappers. A declaration retained in the snapshot may be behaviorally broken. Tests and fresh builds remain mandatory.
6. Run `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, `npm run pack:check`. Compare generated declarations and wrappers after rebuilding; compile both Angular showcases, React and Vue when public APIs change. Exercise native elements and affected interactions in a browser. Document blocked checks and obtain maintainer approval before marking a release complete.

## Phase 3 closure

All eight Phase 3 tasks have implementation or documentation deliverables. v0.0.25 introduces nine source-compatibility tests and a standalone verification command without changing component runtime behavior. The final source snapshot is the baseline for Phase 4 (design tokens and theming). Full build and framework verification require the installed project toolchain; this review does not certify fresh artifacts, accessibility compliance or production readiness.
