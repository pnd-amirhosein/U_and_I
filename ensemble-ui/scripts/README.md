# Ensemble UI tooling scripts

This folder contains the repository's internal build, development, verification, generation, and metadata tooling.

## Structure and conventions

Use `npm run` commands as the stable interface. Entry points are grouped by responsibility; do not introduce new scripts at this directory's root.

| Directory | Responsibility |
| --- | --- |
| `build/` | Clean, finalize and verify compiled packages. |
| `dev/` | Showcase orchestration and local package synchronization. |
| `generation/` | Icon and design-token generation. |
| `validation/` | Source API, accessibility, CSS and token contracts, including reviewed JSON baselines. |
| `metadata/` | Discovery, metadata generation and verification, examples, documentation. |
| `framework/` | Framework diagnostics, Forms, SSR and consumer fixtures. |
| `performance/` | Source/browser benchmarks, resource fixtures and budgets. |
| `playground/` | Experimental playground server, assets and diagnostics. |
| `qa/core/` | Inventory, strict Node runner, reporter and browser-build entry point. |
| `qa/browser/` | Browser matrix and native upgrade. |
| `qa/integration/` | Native/compiled browser contracts and fixtures. |
| `qa/e2e/` | End-to-end runner, workflows and reports. |
| `qa/accessibility/` | Accessibility runners, plans and reports. |
| `qa/consumers/` | Packed consumer matrix and browser worker. |
| `qa/quality/` | Quality gate, resumable checkpoints and final compatibility reporting. |
| `qa/release/` | Isolated release orchestration, preflight and local tarball integrity. |
| `tests/tooling/`, `tests/unit/` | The two explicitly registered Node test suites. |
| `tests/helpers/` | Shared source-test fixtures. |
| `_shared/` | Logging, process execution, packaging and hydration utilities. |

**Baseline-sensitive exceptions:** `test-visual-browser.mjs`, `test-performance-matrix.mjs`, their fingerprinted `qa/visual-*`, `qa/performance-*` files, and shared fixture paths stay in place until an explicitly reviewed baseline-format migration. Moving or editing them would invalidate existing approved references. Do not copy or replace references simply to bypass digest checks.

Terminal output and process execution use `_shared/logger.mjs` and `_shared/process.mjs`. Set `EUI_DEBUG=1` for stack traces and `NO_COLOR=1` to disable ANSI color. New script paths must be reflected in `package.json`, internal imports, runtime URL paths and the QA inventory where applicable.

### Tooling regression tests

- `npm run test:tooling` runs Node’s built-in test runner.
- `npm run test:unit` runs shared library unit tests with the existing `tsx` dependency and Node’s test runner. Both test commands run after compilation in `npm run build`, because some registered tooling tests consume generated metadata. The build-input preflight and source token, CSS and accessibility checks run before cleanup. Do not run standalone tooling tests against a missing or stale manifest.
- Tests use temporary fixtures and do not delete real source files or build output.

### Phase 11 QA inventory and strict evidence

From the complete repository, run `npm run --silent audit:qa > qa-audit.json` for the reviewed test/diagnostic/consumer inventory. A missing sibling consumer is reported as an audit failure, not silently counted as coverage. The library build's inventory regression checks the library files independently of sibling consumers. `npm run --silent test:qa:node > qa-node.json` runs both registered Node suites in isolated child processes, requires complete per-file and overall results and rejects failures, cancellations, skips and todos. Use `-- tooling` or `-- unit` for a single suite. `npm run --silent test:qa:coverage > qa-coverage.json` runs the tooling suite with Node V8 coverage for loaded `.mjs` implementation modules in `scripts/`, excluding tests and the reporter. This does not measure all source files, transpiled mocked component methods, compiled browser coverage, or browser runtime behavior. The optional temporary mocked-instance trace shows which source component classes were constructed; no percentage implies behavioral certification. Run these commands on a full developer install (including Dart Sass and tsx); Node 22 is the tested QA reporter environment. See `docs/QA-INFRASTRUCTURE.md` (repository-only) for the scope, baselines, gaps and next mission.

### Phase 11 compiled integration

After a complete fresh build, run `npm run --silent test:browser:compiled > compiled-components.json`. The separate Chromium diagnostic uses the same reviewed primary recipes, plus explicit supporting Calendar fixtures and rendered selectors. It checks every registration in two fresh documents, including open shadow DOM for Checkbox, public property/method presence, nativeAttrs replacement, every slot placement, all public methods, selected real DOM events, open-popup disposal and fresh remount. The QA audit exposes the plan, not executed coverage. The aggregate `test:frameworks` also requires the report and independently reconciles it against source. See `docs/COMPILED-INTEGRATION.md` for limits and acceptance.

### Phase 11 cross-browser matrix

After a complete fresh build, run `npm run --silent verify:browser-build`. The targeted guard requires the corrected styled-host helper signature in all four known output families and records a SHA-256 digest of `dist/` and `loader/` contents. It does not prove complete source-to-build provenance. Install Playwright 1.58.2 in an isolated directory and set `EUI_QA_PLAYWRIGHT_ROOT` to that directory. Run `npm run --silent test:browser:matrix -- --engine=chromium` (or `firefox` or `webkit`); each engine executes the unchanged native, compiled and E2E fixtures in both registration modes. A failing gate stops subsequent work. Run without arguments for all three engines, or combine three successful single-engine JSON reports with `-- --review <chromium.json> <firefox.json> <webkit.json>`. Review requires identical build and helper digests, host platform and source version, and revalidates nested evidence. This opt-in matrix is separate from the existing 14-stage Puppeteer/framework aggregate. See `docs/CROSS-BROWSER-COMPATIBILITY.md` for exact setup and acceptance.

- `npm run pack:check` verifies the existing artifacts without running prepack or publishing.

## API compatibility gate

Run `npm run verify:api` for a standalone source declaration check. It uses the existing TypeScript dependency and does not require generated bundles. `test:unit` includes the compatibility tests. To produce a candidate for a reviewed release, run `node scripts/validation/verify-api.mjs --snapshot > api-candidate.json` from the package root, compare with `scripts/validation/api-baseline.json`, then explicitly update the baseline after review. Do not commit the temporary candidate or refresh the baseline to bypass a failure. See `docs/API-MIGRATION-0.0.25.md` for scope and limitations.

## Shared terminal format

Scripts use consistent terminal states:

- `INFO` general context
- `STEP` active operation
- `RUN` child command
- `OK` successful sub-operation
- `WARN` recoverable concern
- `ERROR` fatal failure
- `DONE` successful command completion

No external logging package is required by these scripts.


## Design token audit

Run `npm run audit:tokens` (or `node scripts/validation/audit-tokens.mjs` for JSON without npm output) to inventory generated tokens and literal SCSS/TSX references, unused candidates, fallback hooks, duplicate definitions, dark-mode queries and font-size/font-family mismatches. This report is read-only, not a Sass parser or failure gate. The scanner and current-source regression tests run with `test:unit`. `outsideGenerated` is retained; `optionalExternal`, `missingRequired`, and `locallyDefinedReferences` distinguish literal fallback syntax and declaration presence. A fallback or a local declaration is not proof of computed validity. Metadata extraction reuses the scanner for SCSS usage and reports fallback-backed unresolved usages separately; import resolution and manifest expansion remain later work. See `docs/archive/DESIGN-TOKEN-AUDIT.md` for findings and scope.

## Semantic role registry

`packages/core/tokens/semantic.json` is the canonical light/dark role mapping. `audit:tokens` reports `semanticDefinitions`, `semanticReferences`, `semanticMismatches`, `semanticMissingPrimitives` and `unregisteredSemanticReferences` separately from generated primitive definitions. The static audit checks fallback membership, not media-query scope; the semantic regression suite uses the existing PostCSS dependency to verify the correct fallback for each pilot declaration in its actual dark/light context. Metadata values for registered roles are light fallback expressions (`var(--color-…)`), not computed colors. Preserve nested primitive fallbacks at the consuming declaration. See `docs/SEMANTIC-TOKENS.md`.

## Component token registry

`packages/core/tokens/component.json` defines component owner directories and fallback targets. `audit:tokens` reports `componentDefinitions`, `componentReferences`, `componentMismatches`, `componentMissingFallbacks` and `componentNameCollisions`. These checks are static; the existing semantic scheme tests still verify the inner color fallback. Component metadata values preserve the complete light fallback expression; the manifest shape is unchanged. See `docs/COMPONENT-TOKENS.md`.

## End-to-end workflows

After a complete fresh build, run `npm run --silent test:browser:e2e > e2e.json`. Eight representative workflows use actual browser-driven actions with fresh pages in both registration modes. Ordered checkpoints, trusted event counts and browser errors are validated by the aggregate framework review. See `docs/END-TO-END-TESTING.md` for scope and remaining obligations.

## Runtime theme build

`npm run build:theme` compiles the independent ESM entry into `dist/theme`, including declaration files and module-format descriptor. The core build invokes it after Stencil. `npm run tokens` regenerates both token outputs through `generate-design-tokens.mjs` using fresh temporary TypeScript compilation. The runtime regression suite verifies that the generated name list matches all canonical registries. `verify:package` imports the theme entry without DOM globals and checks supporting files; `pack:check` includes them. See `docs/RUNTIME-THEMES.md`.

## Color-scheme regression checks

`audit:tokens` reports shared `schemeBlocks` separately from raw `darkQueries`. `test:unit` verifies the 123 migrated branches, the runtime ownership/overlay behavior, and compiles every scheme consumer with the existing Dart Sass dependency. The Sass compilation test is explicitly skipped only when that dependency is absent in a source-only test environment. A normal developer install should run it without skips. See `docs/COLOR-SCHEMES.md`.

## Strict token generation gate

`npm run tokens` validates canonical sources before writing either checked-in token output. `npm run verify:tokens` uses the same pipeline in read-only check mode and fails on stale output or invalid registries/references. It runs before `build:prepare` cleanup. No dependencies are added; TypeScript and PostCSS are existing build dependencies. The inventory command `audit:tokens` remains non-failing. Metadata extraction follows literal Stencil style associations and inline TSX references; the public schema remains unchanged. See `docs/TOKEN-GENERATION.md`.

## CSS architecture audit

`npm run audit:css -- --summary` prints aggregate source measurements; `node scripts/validation/audit-css.mjs > css-audit.json` writes the full read-only report. The audit uses existing PostCSS and TypeScript dependencies; it inventories declared owners and unencapsulated selector roots, selector nesting, important declarations, layout/direction/literal candidates, token adoption and exact repeated groups. It is not a Sass compiler, computed specificity calculation or strict gate. Six fixture/source regressions are included in `test:unit`. See `docs/archive/CSS-ARCHITECTURE-AUDIT.md` for definitions, exclusions and the Phase 5 migration plan.

The EUI-5.02 audit recognizes narrow `:where(eui-...)` owner guards and includes nine additional source/DOM-fixture tests in `css-isolation.test.mjs`. See `docs/CSS-ISOLATION.md` for the owner map and migration boundaries.

## CSS specificity regression checks

`css-specificity.test.mjs` checks the targeted sheets' nesting and important declarations, Stepper state precedence, compact Input geometry declarations, Paginator hover gates, scoped autofill and Calendar event rule ordering. It additionally compiles the changed styles with Dart Sass when installed and checks emitted selector paths. The normal developer installation should execute all Sass tests without skips. See `docs/CSS-SPECIFICITY.md` for manual browser checks and migration details.

## Shared Sass foundations

The token gate validates the two declaration-only shared styling modules and their explicit `@use` / `@include` calls. `expandSharedStyles()` in `audit-tokens.mjs` supports only these known modules for metadata token usage and tests, not general Sass evaluation. The source CSS/token audits still count physical authored declarations and references (a shared declaration is counted once). `css-foundations.test.mjs` also compares the real Sass output against in-place expansion when Sass is installed. See `docs/CSS-FOUNDATIONS.md`.

### CSS architecture verification

Run `npm run verify:css` to check the authored core SCSS against `scripts/validation/css-baseline.json`. The gate runs before build cleanup. `npm run audit:css -- --summary` is informational; `node scripts/validation/verify-css.mjs --snapshot` prints a candidate baseline for explicit review only. See `docs/CSS-COMPATIBILITY.md` for exceptions, limitations and the Phase 5 review.

## Accessibility and forms inventory

`npm run audit:accessibility -- --summary` prints source evidence counts; `node scripts/validation/audit-accessibility.mjs` emits the full line-level report. The read-only audit uses the existing TypeScript and PostCSS dependencies, scans all registered TSX components recursively, records explicit JSX and imperative evidence separately, and reviews authored SCSS and Angular integration. It does not resolve arbitrary spreads/HTML, compiled DOM, transitive behavior, computed styles or assistive technology semantics. No build gate is added. See `docs/archive/ACCESSIBILITY-FORMS-AUDIT.md`.

## Accessibility compatibility gate and compiled smoke checks

`npm run verify:accessibility` compares the reviewed component registry with authored native/role/form contracts and Angular selector/bridge coverage. It runs before build cleanup; it is not WCAG conformance validation and does not replace behavioral tests. Review intentional contract changes explicitly. After a fresh `npm run build`, run `npm run test:browser:a11y` to exercise real lazy-loaded Stencil controls in Chromium using the existing Puppeteer dependency; missing prerequisites fail rather than skip. See `docs/ACCESSIBILITY-COMPATIBILITY.md` for the matrix and remaining validation.


## Performance audit (Phase 8)

Use `npm run --silent audit:performance -- --label "fresh local build"` after `npm run build` and `npm run pack:check` to produce JSON for the exact package inventory. `npm run --silent benchmark:computation -- --runs 20 --warmups 5` measures source helpers; `npm run --silent benchmark:browser -- --runs 10 --warmups 2 --label "fresh local build"` exercises compiled components through Puppeteer. Redirect each output to a JSON file. These are informational commands, not timing gates. See `docs/archive/PERFORMANCE-AUDIT.md` for measurement definitions and limitations.

## Phase 9 integration acceptance

After `npm run build`, `npm run sync:angular`, `npm run sync:react` and `npm run sync:vue`, run `npm run --silent test:frameworks > framework-review.json`. As of v0.0.101 this sequentially runs fourteen diagnostics (including compiled integration and end-to-end testing), validates named checks and current report versions, applies unchanged performance budgets, and compares packed and audited file counts. It does not rebuild or synchronize. The disposable packed consumer installs offline by default; `-- --online` explicitly enables registry access for that stage. Progress goes to stderr, combined JSON to stdout. Failed pack/audit preflight stops downstream checks; other failures are recorded and the runner continues. Existing individual commands remain available. Not a mandatory build gate. See the Phase 9 report for scope and limitations.


## Metadata and documentation audit (Phase 10)

Run `npm run --silent audit:metadata > metadata-audit-089.json` from `ensemble-ui`. It inventories source AST declarations and descriptive JSDoc, the configured discovery glob, existing manifest and Stencil docs JSON, directory README ownership, and literal showcase routes and tag occurrences. Missing generated artifacts are reported as unavailable; source versions do not establish freshness. It neither generates documentation nor compiles templates, and gaps are advisory rather than build failures. Ten tooling regressions protect the scanner. See `docs/archive/METADATA-DOCUMENTATION-AUDIT.md`.

## Component discovery (EUI-10.02)

`npm run metadata` walks `src/components` recursively, extracts literal Stencil registrations and their properties, resolves existing token metadata, validates the authored `scripts/metadata/catalog.json` against the extracted tags, and publishes discovery fields in the existing manifest. No new export or runtime dependency. `npm run verify:metadata` checks the generated catalog, source paths, property names, initializer expressions, optionality and copied metadata declaration; `verify:package` invokes the same check. `audit:metadata` remains advisory and distinguishes catalog descriptions from source JSDoc. Add a catalog entry when adding a registration; do not use role or category as a registration filter.

### Property documentation (EUI-10.03)

`metadata` extracts JSDoc and source type spelling with a syntax-only initializer classification. `verify:metadata` rejects missing or stale property documentation as well as discovery drift. `audit:metadata` exposes `propertyReference` with counts, missing descriptions and manifest differences. No initializer code is evaluated.

### Installation reference

`npm run generate:installation` regenerates the marked compatibility and migration tables in `installation.md` from package declarations and `metadata/installation.json`. Metadata audit/verification checks the tables, named source members, documented commands, entrypoints and guide links; pack verification also checks linked files in the actual npm inventory. Consumer guidance tests additionally check marked setup examples against real package declaration exports, typecheck native and theme examples, and protect the controlled Forms and upgrade/rollback guidance. This is static guidance parity, not a consumer install or runtime certificate.

## Visual regression (EUI-11.05)

Use `npm run test:browser:visual -- capture <engine> <new-candidate-dir>` after a verified fresh build; review `index.html` and explicitly `approve <candidate-dir> <new-baseline-dir>`, then `compare <engine> <baseline-dir> <new-result-dir>`. No automatic baseline updates. See `docs/VISUAL-REGRESSION.md` for the reviewed plan, output-directory requirements and acceptance sequence.

## Asset licensing gate

Run `npm run --silent audit:licenses` for the read-only asset and lockfile license inventory. `npm run verify:licenses` fails on open rights reviews and runs before npm publication; ordinary development builds only require integrity, not release authorization. See `docs/ASSET-LICENSING.md`. Keep reports outside the repository.

### Dependency and security checks

`npm run --silent audit:dependencies` reads all five project locks without network or install. `npm run --silent audit:security` explicitly contacts the approved configured npm registry and fails on findings or unavailable evidence; `npm run --silent verify:security` also requires all static reviews to be resolved. Both licensing and security gates protect npm publication; ordinary builds remain offline. See `docs/DEPENDENCY-SECURITY.md`. Keep reports external.

- `npm run audit:distribution` inventories the actual offline dry-run package, fingerprints files and records bundle import/marker/source-map clues. `pack:check` enforces the reviewed path counts and package budgets; `prepack` runs the full build followed by that check.

- `npm run audit:contracts` compares verified metadata, source API, peer ranges, token/icon names and reviewed packaged declarations against the v0.0.112 baseline. Normal package verification enforces the comparison; `-- --snapshot` prints a review candidate only. See `docs/COMPATIBILITY-POLICY.md`; no automatic baseline updates.

### Phase 12 isolated release workflow

Run `npm run release:pipeline -- plan` for read-only preflight and stage inventory. See `docs/RELEASE-PIPELINE.md` for opt-in isolated installation, checkpoint recovery and release boundaries. Ordinary builds are unchanged.

### Candidate readiness

`npm run --silent audit:candidate` inventories the current five-project source, rights/security review records and existing browser/reference prerequisites without building or installing. Optional `--cache-index` scans producer URL keys, not cache integrity/completeness. See `docs/RELEASE-CANDIDATE.md` for the reviewed full-run procedure.
