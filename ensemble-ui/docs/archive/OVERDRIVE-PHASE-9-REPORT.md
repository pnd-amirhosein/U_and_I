# Overdrive Phase 9 | Cross-framework integration review (v0.0.88)

**Status:** implementation complete, final local acceptance pending. Phase 9 is not a blanket compatibility or SSR certification. No component, CSS, wrapper generator, adapter, public export or dependency changes in EUI-9.09. This mission consolidates evidence and composes existing release diagnostics.

## Mission ledger and evidence

| Mission | Release | Implemented scope and recorded acceptance |
|---|---|---|
| 9.01 Framework integration audit | 0.0.80 | 39 source registrations, 336 properties, 49 decorated events, 24 methods; generated Angular/React/Vue inventories and declarations. Maintainer's regenerated wrappers match all declared member names. Initial archived 27 missing properties are resolved in local generated files. Missing compiled Angular/Vue targets in early reports were distinct from wrapper parity. |
| 9.02 Native contracts | 0.0.81 | Maintainer Chrome 157 report: lazy and individual registration, 39 each, five groups each, 12 serialized entries each, no browser errors. |
| 9.03 Angular wrapper improvements | 0.0.82 | Separate wrapper vs native-loader showcase ownership. Snapshot version and shared peer preflight. Maintainer approved the three wrapper tests after explicit DOM detachment in the fixture; no runtime portal cleanup patch. |
| 9.04 Angular consumer compatibility | 0.0.83 | Published file byte comparison; seven Forms cases, eleven control matrix, named template-driven control, updateOn blur and representative native interactions. Maintainer reported success, no raw complete Karma log supplied. |
| 9.05 React wrappers and Forms | 0.0.84 | Optional `useEuiField` hook; shared event/focus boundary, linked Vite consumer. Hotfix corrected Shadow DOM mount and focus assumptions and allowed only the linked font directory. Maintainer's 0.0.85 report passed all five groups and eleven fields, no browser errors. |
| 9.06 Vue wrappers and Forms | 0.0.85 | Optional composable with computed bindings, template refs and scope disposal; no new dependencies. Maintainer's 0.0.85 report passed all five groups and eleven fields, no browser errors. |
| 9.07 SSR and hydration safety | 0.0.86 | 11/12 initial server probes passed; Angular import failed due to package self-resolution. Reverified in 0.0.87: 12/12 passed, native upgrade both modes passed. |
| 9.08 Exports and generated typing | 0.0.87 | Build finalizers remove private intermediate APF scopes and machine-dependent declaration trees, normalize ESM boundaries and preserve CJS. Maintainer reports independent tarball install, all 106 export targets, 697 verified files, three typing probes and 12/12 packed server probes. |
| 9.09 Cross-framework review | 0.0.88 | Source Forms parity check; review runner validates full report groups, version, package inventory and unchanged performance budgets. Final current-build execution required. |

Provenance: the 0.0.85 React/Vue evidence is preserved in `scripts/framework/baselines/local-v0.0.85-summary.json`; the three 0.0.87 reports are condensed in `scripts/framework/baselines/local-v0.0.87-summary.json`. These summaries reproduce maintainer-provided facts, not independently authenticated or byte-identical copies of the original reports. Both sets of reports explicitly say `freshnessVerified: false`. Native and Angular approvals are historical, not post-0.0.87 client regression results. The release author cannot compile current distribution or execute all framework browser consumers here.

## Verified boundaries

| Contract | Evidence | Still outside this evidence |
|---|---|---|
| Native lazy and individual registration | 0.0.81 browser, 0.0.87 native upgrade, all 39 registered | Every component interaction, mixed registration, pre-definition object property assignment, other browser engines |
| Angular wrappers / Forms | 0.0.82–83 approval, 0.0.87 packed declarations and DOM-free imports with compiler preloaded | Post-layout-change browser regression, zoneless automatic detection, direct emitter subscriptions, Angular platform-server/hydration |
| React wrappers / Forms | 0.0.85 linked StrictMode browser and 0.0.87 packed typing/server render | React 18 runtime, independent packed browser build, React Hook Form execution, hydration/RSC |
| Vue wrappers / Forms | 0.0.85 linked browser and 0.0.87 packed typing/server render | Vue minimum peer-version matrix, independent packed browser build, VeeValidate execution, full hydration or bare wrapper v-model |
| Publication | 0.0.87 independent actual npm tarball installed online; all expected files byte-compared, portable layout checked | Public npm publishing (root remains private), cache-only install, complete transitive pinning, broader Node/TS version matrix |
| SSR | 12 isolated Node 22.23.2 probes pass both local and packed; 39 individual imports, 78 registration calls; module typeless warnings absent | React hydrateRoot, Angular hydration, Vue hydration, Next.js/Nuxt and framework-specific server-rendered component internals |

The direct peer versions in the independent 0.0.87 install were Angular core/common/compiler/forms/platform-browser 20.3.30, RxJS 7.8.2, React/React DOM 19.2.8, Vue 3.5.42, @types/react 19.2.18 and @types/react-dom 19.2.5. They do not prove every declared supported range. Native NodeNext and bundler probes were strict without skipLibCheck; framework bundler consumer probe used skipLibCheck. React SSR omitted both model strings from representative HTML, while Vue serialized both. Neither result alone proves hydrated accepted state. The two expected Stencil no-document messages are not module-format warnings.

## Shared Forms domain contracts

The new source regression executes the actual Angular `viewValue` and shared React/Vue `fieldValue`/`isFieldValue` helpers with representative canonical values for the same eleven tags. No source adapter merge is needed. Canonical domain equivalence does not imply identical normalization of arbitrary input, reference identity, lifecycle or form ownership.

| Tag | Canonical value | Integration distinctions |
|---|---|---|
| eui-input, eui-textarea | string | Angular normalizes null to empty string; React/Vue accept typed parent values |
| eui-dropdown, eui-auto-complete | selected item or scalar, null for explicit empty | Preserve object identity and valid falsy values. Shared boundary rejects undefined event details; undefined input becomes null for selection controls |
| eui-chips | array | Angular copies accepted array; shared helper does not clone application state |
| eui-datepicker | valid Date or null | Angular copies valid Date; shared canonical validation rejects invalid dates |
| eui-checkbox | string literals 'null', 'false', 'partial', 'true' | Not booleans; required checkbox semantics are separate from accepted state |
| eui-radio-group | string or null | Preserve explicit empty selection |
| eui-slider | finite number in [0,1] | Angular clamps on model write; shared event boundary rejects out-of-range values |
| eui-toggle | nonnegative integer | Angular truncates/clamps model writes; core resolves valid options |
| eui-color-picker | six-digit hex string | Angular expands valid shorthand and uppercases model writes; shared canonical event validation requires six digits |

Angular's CVA accepts a pending view value locally before invoking Angular's change callback, including deferred blur/submit modes. React and Vue expose requests without accepting them into the host; the parent owns acceptance, transformation and rejection. All three expose eleven controls, but nine core elements are form-associated custom elements; Input, Textarea and standalone Radio use existing native field paths. Native FormData is serialized data, not a substitute for application domain models.

Customer-facing integrations remain optional: `ensemble-ui/angular/forms`, `ensemble-ui/react/forms`, `ensemble-ui/vue/forms`. Use ordinary generated wrappers when no adapter is required. Native customers use the loader OR individual registration. Do not initialize the lazy loader for the same document as the generated wrapper strategy without separate mixed-registration verification. No diagnostic HTML, Puppeteer, Karma, Vite test page or release runner is customer infrastructure. Vue explicit `v-bind`/template-ref composable is supported; bare `v-model` on generated wrappers remains unestablished. See [Angular Forms](../ANGULAR-FORMS.md), [React Forms](../REACT-FORMS.md), [Vue Forms](../VUE-FORMS.md) and [Native integration](../NATIVE-INTEGRATION.md).

## Package and performance review

| Metric | Approved 0.0.79 inventory | Maintainer 0.0.87 packed consumer | Change |
|---|---:|---:|---:|
| Tarball bytes | 3,055,359 | 3,083,366 | +28,007 (+0.92%) |
| Files | 676 | 697 | +21 |
| Distinct export targets | 102 | 106 | +4 |

The 0.0.79 measurement is npm pack dry-run and the 0.0.87 measurement is actual npm pack; both use npm publication inventory without lifecycle rebuild. This comparison is descriptive, not an isolated optimization benchmark. The actual 0.0.87 tarball is 266,634 bytes below the established 3,350,000-byte ceiling. Its report does not include raw, independent gzip/Brotli, fonts or icon marker inventory, so full budget compliance is **not established**. No budget relaxation or updated timing/heap threshold is justified. The Phase 8 minimum export budget stays at 102 for historical verification; the Phase 9 review explicitly requires 106 current export targets. The full current package report and the original budget verifier's result are nested in the combined report. Actual and dry-run compressed byte sizes are recorded separately rather than assumed equal. No new runtime optimization or performance improvement is claimed.

## One internal acceptance command

Run from `ensemble-ui`, with all library and showcase dependencies already installed. Use a complete build, not a partial `dev:react` or `dev:vue` build. Synchronize after compilation, particularly Angular's byte-exact snapshot. Do not modify the source/build while the tests are executing.

```powershell
npm run typecheck
npm run build
npm run sync:angular
npm run sync:react
npm run sync:vue
npm run --silent test:frameworks > framework-review-088.json
```

The isolated tarball installation is offline by default. If the cache is incomplete, and registry access is intended, use `npm run --silent test:frameworks -- --online > framework-review-088.json`. This affects only the existing packed-consumer stage; no dependency update or installation into the library/showcases occurs. Individual diagnostics are unchanged and can still be rerun separately. The runner is optional, not part of the mandatory build. It executes sequentially with the original child diagnostics' own deadlines, not a global timeout. It prints per-stage progress to stderr; combined JSON goes to stdout. Captured text logs retain their last 24,000 characters; structured child reports are included in full when JSON parsing succeeds. A failing package or wrapper audit preflight prevents misleading downstream execution. Other failures are recorded while remaining stages run. A failed stage or inconsistent packed/audit file count results in a nonzero exit. The review does not certify fresh artifacts cryptographically, and the runner does not build or sync automatically.

The twelve stages are `pack:check`, `audit:frameworks`, `test:browser:a11y`, `test:browser:native`, `test:browser:upgrade`, `test:angular:wrappers`, `test:angular:forms`, `test:react:forms`, `test:vue:forms`, `test:ssr`, `test:package:consumer`, `audit:performance`. The review checks named report groups and versions, 39 source registrations as currently inventoried, all three wrapper inventories, eleven form fields, both native modes, all twelve server cases (including no module-format warnings), 106 exports and independent installation byte-count coverage. Angular text summaries must report 3 and 7 successes respectively. Text-only pack/accessibility stages use the existing commands' exit status. Performance uses unchanged `checkBudgets` with the full report; package reconciliation requires identical file counts, not identical gzip sizes. Individual checks have their original scope; a combined pass is not exhaustive compatibility certification.

## Remaining engineering work

- Phase 10: metadata/documentation audit (10.01, 0.0.89), component discovery (10.02), properties/types/defaults (10.03), events/methods (10.04), slots/composition (10.05), tokens/style contracts (10.06), equivalent framework examples (10.07), interactive playgrounds (10.08), installation/migration (10.09), documentation generation validation (10.10, 0.0.98). Several older overview sections describe adapters as future work; review historical vs current guidance rather than silently treating old audit notes as current instructions.
- Phase 11 (0.0.99–0.0.108): real compiled lifecycle and native input paths, browser and framework version matrices, actual framework hydration and packed browser consumer builds, physical assistive technology, performance/resource regression and CI. The earlier styled-host Dropdown hydration defect remains open; investigate real compiled setter inputs before proposing a correction. Positive post-GC heap trends remain advisory, not proof of leaks or plateau.
- Phase 12 (0.0.109–0.0.117): production release work, notices/font redistribution rights (especially Yekan Bakh), actual dependency/security review, publishing configuration and release acceptance. Do not treat successful local tarball installation as license clearance or public release authorization.

Phase 9 final acceptance requires the maintainer's full 0.0.88 review report and normal build/typecheck results. If they pass, close Phase 9 on 0.0.88 and begin Phase 10 on 0.0.89. At implementation completion, 76 of 106 missions are implemented; approval is pending for this mission. No work on Phase 10 is included in this release.
