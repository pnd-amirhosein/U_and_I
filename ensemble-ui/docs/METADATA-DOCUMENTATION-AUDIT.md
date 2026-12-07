# EUI-10.01 · Metadata and documentation audit (v0.0.89)

## Scope and reproducibility

This audit starts from accepted v0.0.88 including the Angular teardown, React Shadow DOM/font and Angular Forms Shadow DOM fixture corrections. It is an inventory mission, not a component API or metadata-schema migration. No runtime, styling, generator, public exports or dependency ranges are changed. See `scripts/metadata/baselines/source-v0.0.88-summary.json` for the detailed source and archived artifact comparison. That baseline is internal, not part of the npm publication.

Run `npm run --silent audit:metadata > metadata-audit-089.json` from `ensemble-ui`. The command is read-only and advisory. Missing generated files are explicitly marked unavailable; an invalid JSON file or unsupported discovery glob is an audit error. Source version alone does not establish artifact freshness. For comparisons against fresh outputs, run the usual full build first. The audit never compiles or regenerates metadata and does not change `test:frameworks` or the performance budgets.

## Existing documentation architecture

- Authored Stencil TSX decorators and shared types define component contracts; `scripts/_shared/api-contracts.mjs` provides the existing recursive contract inventory.
- `stencil.config.ts` requests `docs-readme` and `docs-json` (`dist/components.json`) alongside the native and framework outputs. The compiler JSON includes props, events, methods, descriptions, slots, styles, dependency information and a type library. It is a generated snapshot, not an independently maintained specification.
- The handwritten `scripts/metadata/index.ts` pipeline extracts props, normalizes raw type strings, resolves tokens using the existing token audit, writes `dist/metadata/manifest.json`, copies its declaration contract, and removes temporary intermediates.
- Public metadata exports remain `ensemble-ui/metadata` (types only) and `ensemble-ui/metadata/manifest.json`. Schema 1 contains `sourceFile`, `props`, `tokens` per tag; prop records contain name, raw/normalized type, initializer text if present, syntactic optionality and explicit decorator settings. It has no description, category, event, method, slot, composition or usage-example field. Token values are registry definitions/light fallback expressions, not computed values. Do not equate missing initializer with a runtime default of `undefined`, or `optional` with a guarantee of HTML requiredness. The normalizer uses string heuristics; literal shared unions are expanded for a specific shared-types import, not a full type checker.
- `installation.md`, `overview.md`, `ANGULAR-APF.md` and the topic/migration documents provide valuable integration and engineering guidance. They are not a single per-component reference. Four sibling showcases contain authored examples and theme playgrounds. The two Angular showcases use native elements or generated wrappers respectively; React and Vue use generated wrappers. Internal diagnostics are not customer examples.

## Source baseline (actual authored source)

| Contract | Total | Descriptive JSDoc | Without descriptive JSDoc |
|---|---:|---:|---:|
| Component classes | 39 | 0 | 39 |
| Properties | 336 | 79 | 257 |
| Events | 49 | 13 | 36 |
| Methods | 24 | 24 | 0 |

All 336 props have an explicit type annotation; 167 have initializer expressions, 169 do not. This is a syntactic count, not a semantic default analysis. A JSDoc block containing only tags (such as `@deprecated`) is not counted as prose; prose coverage is not proof of correctness. Source additionally contains 14 distinct per-component slot contracts and three distinct per-component imperative `CustomEvent` names. These are separate from decorated events and should not be silently merged into a new public contract.

### Discovery defect (confirmed from current generator)

`componentsGlob: 'src/components/*/*.tsx'` in `scripts/metadata/config.ts` covers 30 registrations and 272 props, omitting 9 registrations and 64 props:

| Omitted tag |
|---|
| eui-calendar-header |
| eui-calendar-navigator |
| eui-day-view |
| eui-decade-card |
| eui-month-card |
| eui-month-view |
| eui-week-view |
| eui-year |
| eui-year-card |

All nine live in `src/components/calendars/eui-calendar-body/`. These are registered/exported components, not candidates for removal. A discovery category such as supporting Calendar component may guide navigation, but must not hide them from the complete inventory. Mission 10.02 should implement recursive discovery and assert exact source tag/prop parity; it should then add a deliberate discovery classification rather than infer public API status from directory depth. The current mission records the defect without changing schema 1 or generated files.

### Generated artifacts (archived evidence only)

| Snapshot | Tags | Props | Interpretation |
|---|---:|---:|---|
| Actual source | 39 | 336 | Current source baseline |
| Current generator selection | 30 | 272 | Determined from configured glob and source paths |
| Archived custom manifest | 30 | 245 | Nine omitted tags plus 27 missing properties on included tags |
| Archived Stencil docs JSON | 39 | 309 | All tags; same 27 missing properties |

The 27 missing names are `name`, `form` and `required` on nine FACE controls: Autocomplete, Checkbox, Chips, Color Picker, Datepicker, Dropdown, Radio Group, Slider and Toggle. This is evidence of archived staleness, not a claim about the maintainer's current build. Phase 9's actual fresh declaration comparison passed; it did not measure custom metadata completeness. The archived Stencil JSON contains all decorated event and method names, and no missing source slot names; it has no usage examples in its `usage` maps. Seven archived slot records have no description. Matching names do not prove complete type, signature or default equivalence. Manifest comparison checks initializer text and optional flags only on overlapping properties; whitespace/source expressions are not evaluated. Raw types are inventoried for later reference work; full type resolution and decorator-attribute semantics are deferred.

### Directory README collisions and a confirmed stale example

There are 30 `readme.md` files for the 39 source registrations. The nested Calendar directory has one README for nine components, currently headed `eui-year`; its property table/dependency graph identify a different supporting component. The top-level Calendar directory README is headed `eui-month-card`, not `eui-calendar`. Radio and Radio Group share one README headed `eui-radio-group`. Directory-level output cannot serve as a unique tag-keyed reference for all of these. Only Button's README has manual text above the auto-generated marker (excluding headings). It is headed `ensemble-button` and includes `size="2xl"`, while actual Button `ComponentSize` and its runtime size normalization accept `sm`, `md`, `lg`. The example should be corrected when the example/reference workflow is implemented; do not extend the runtime enum to match old documentation. Preserve authored introductions rather than overwrite them with generated sections.

## Showcase baseline

| Showcase | Literal route entries | Example page files scanned | Distinct registered tags mentioned |
|---|---:|---:|---:|
| Native Angular host | 31 | 31 | 30 |
| Angular wrappers | 32 | 32 | 30 |
| React | 31 | 31 | 30 |
| Vue | 31 | 31 | 30 |

Each covers the same 30 registered tags in the audited source page files; the same nine Calendar supporting tags are not directly mentioned. Radio and Radio Group are combined on one page. Fonts and Table are documentation/style topics, not missing custom elements (Table uses native `table` with EUI CSS classes). Angular wrappers additionally has a dedicated Forms page; React and Vue include the optional Forms example in their Input pages. Literal navigation paths and literal configured route keys reconcile in all four apps. This is a source occurrence/route-key inventory only; it does not resolve imported aliases, dynamic templates, page ownership, conditional branches, validate all literal prop values or certify runtime rendering. Angular scans flat `*.component.ts` files, React `src/pages/*.tsx`, Vue `src/pages/*.vue` except the placeholder. Internal contract fixtures, root and theme playground content are intentionally excluded. The scanner follows the current literal route conventions, not arbitrary future router syntax. A tag occurrence may be an incidental nested example rather than a dedicated component page.

## Prioritized gap register and delivery plan

| ID | Priority | Observed gap / task | Mission and acceptance criterion |
|---|---|---|---|
| D01 | High | Shallow glob omits nine registered tags and 64 props; manifest has no discovery fields. | 10.02: recursive, unique tag inventory; explicit categories, descriptions and primary/supporting classification; preserve all public exports. |
| D02 | High | 257 props lack descriptive source JSDoc; current type normalization and raw initializer semantics are limited. | 10.03: source-grounded reference, describe all props and explicit/default/controlled semantics; validate against declarations. |
| D03 | High | Manifest omits 49 decorated events and 24 methods; 36 events lack prose; imperative events need separate review. | 10.04: documented signatures, canonical vs legacy events, payloads, timing and async methods. |
| D04 | High | Manifest omits slots; generated README collisions obscure Calendar/Radio; seven archived slot descriptions blank. | 10.05: per-tag slot/composition reference; distinguish actual slot contracts from recommended layout. |
| D05 | Medium | Tokens are names and registry/light expressions only, no usage or customization guidance per component. | 10.06: document primitive/semantic/component hooks, modes, typography, direction and external fallbacks; no computed-color claims. |
| D06 | High | Old Button sample invalid; current showcase examples are not yet systematically validated as portable snippets. | 10.07: inspect, correct and validate actual examples in all four integrations; include state ownership, forms, events and native vs wrapper registration. |
| D07 | Medium | Existing demos and theme playgrounds are not a uniform contract-driven component playground. | 10.08: build interactive examples from supported properties; source code and behavior agree. |
| D08 | High | Existing installation guidance is local/private-package oriented, older migration notes are spread across phase documents. | 10.09: consolidated installation/import/version guidance and explicit SSR/Forms limits; no public-registry availability claim before Phase 12. |
| D09 | High | Two generated documentation outputs, shared directory README names, historical snapshots, no full docs freshness/parity workflow. | 10.10: deterministic generation and documented verification; source is authoritative, retain additive compatibility or explicitly version schema; no duplicate manual API facts. |

Do not treat 39 registrations as 39 standalone product pages without an explicit discovery decision. Do not conflate package export availability, template typechecking, example runtime behavior or hydration certification. Phase 11 retains the accepted integration risks and visual/browser/AT/performance scope. Phase 12 retains publishing, security and font licensing requirements.

## Verification boundaries

Ten new tooling tests exercise AST coverage, shallow/recursive discovery, separate artifact drift, absent defaults, missing and duplicate records, slot coverage, README ownership, literal showcase paths, missing-artifact handling and source inventory reconciliation. They run in `test:tooling`; the advisory audit is not a new build failure gate. No fresh Stencil build or real showcase compilation is claimed by this audit. All generated files in the release patch are intentionally excluded. Source-only work needs no customer code or new dependencies. Full typecheck/build and existing browser acceptance remain local release checks.
