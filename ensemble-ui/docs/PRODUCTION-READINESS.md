# Production readiness and development

> Ensemble UI 1.0.0 has been published as `@ilecy/ensemble-ui`. The development guidance below remains applicable. The original Phase 12 readiness checklist is historical. Future releases use the normal producer npm lifecycle, with the retained quality and distribution checks.

The 1.0.0 producer package has been accepted and published. The original development milestones below are retained for engineering context and the future LAB project.

## Local development

- Use a Node version allowed by `package.json`; Node 22 is the established QA environment. Keep the existing working dependencies. For a genuinely new checkout, use the reviewed lockfiles and an approved registry/cache, preferably in an isolated workspace. A failed `npm ci` can remove the previous installation. Do not run it in a working checkout merely to validate a change.
- The build expects local npm executables (`stencil`, `tsc`, `tsx`, and for the full build `ng-packagr`) and the single reviewed Hubot Sans WOFF2 under `src/fonts/`. Restore assets from your authorized local copy; a valid WOFF2 header is not a license check. Browser downloads are not needed for the normal build. For a deliberately provisioned browser-enabled environment see [Quality gates](QUALITY-GATES.md).
- From `ensemble-ui/`, run `npm run build` followed by `npm run pack:check`. The normal build checks required local inputs, validates source tokens/CSS/accessibility, cleans generated output, generates assets and builds core metadata and all three adapters. Tooling and unit tests run on the fresh outputs before final export/package verification. Standalone tooling tests may require a current `dist/metadata/manifest.json`; do not expect them to pass against a clean source tree before compilation.
- Use `npm run dev:angular`, `npm run dev:angular:web`, `npm run dev:react` or `npm run dev:vue` for the established showcase workflows. Stop watchers before a build that removes generated output. `npm run typecheck` may need generated declarations; run it after the first build of a clean checkout.
- The preflight is intentionally local and read-only; it does not install missing dependencies, check every transitive package, prove that binaries execute or certify font integrity. A later compilation failure can leave partial generated output. No automatic rollback of compiled distributions is promised.

## Ownership and documentation

Core component sources, authored theme/asset sources, wrapper generation configuration, Forms adapters, the reviewed metadata catalog and examples, lockfiles, and regression fixtures are canonical. Generated Stencil declarations, distributions, wrappers, the metadata manifest, and the development website are rebuildable outputs. See [tooling organization](../scripts/README.md) for script responsibilities. Keep established npm command names, use reviewed API/token/CSS/accessibility baselines rather than refreshing them to hide regressions, and retain the approved visual and performance references.

The `docs/archive` material is historical context, not a current compatibility claim and not published as part of the npm package. Preserve active reference guides until LAB has migrated and verified them. The generated consumer guide, installation tables and example reference are regenerated from their canonical data (`npm run generate:docs`) when relevant contracts/version change; do not hand-edit generated sections. Keep engineering evidence outside the checkout. See [documentation index](README.md) for the pre-LAB policy.

## Release obligations

A historical pass cannot certify a different compiled package. The following gates remain open until evidence for the intended candidate is reviewed. Passing a development build is not permission to publish.

| Obligation | Owner milestone | Required resolution |
| --- | --- | --- |
| Font and asset redistribution rights | 12.02 | Inventory and notice tooling delivered in 12.02; Yekan Bakh is excluded in 0.0.117; icon provenance and source/bundle notices remain blocked. See [asset licensing](ASSET-LICENSING.md) and `npm run verify:licenses`. |
| Dependencies and security | 12.03 | Inventory and security gates delivered in 12.03; selected advisories, missing integrity, lifecycle and live-registry acceptance remain open. See [dependency security](DEPENDENCY-SECURITY.md). Do not infer safety from a successful build. |
| Package contents and access | 12.04 | Reviewed path-count policy and package audit delivered. See [distribution policy](DISTRIBUTION.md); actual fresh package, complete bundled notices and registry/access authorization remain open. Keep `private: true`. |
| Public API and version policy | 12.05 | Policy and conservative baseline gate delivered. See [compatibility policy](COMPATIBILITY-POLICY.md); review actual fresh declarations and keep behavioral acceptance open. Do not narrow existing ranges without review. |
| Isolated release preflight and recoverable validation | 12.06 | Check actual environment and dependencies before destructive steps, preserve failed logs and verify evidence before resuming; avoid install/browser downloads on the working checkout. |
| Consumer guidance | 12.07 | Current installation guide, controlled-form examples, migration and rollback checks delivered. Static source and declaration checks do not replace fresh packed-consumer execution. |
| Clean installation and exact candidate compatibility | 12.08 | Use the [candidate readiness guide](RELEASE-CANDIDATE.md), then run the full mandatory suite against one candidate with matching source/package fingerprints, both framework profiles and all browser gates. Preserve approved references; complete manual evidence and resolve rights/security before accepting a full candidate artifact. |
| Final approval | 12.09–12.10 | Resolve blocking obligations, document known limits, explicitly authorize distribution and establish maintenance. |

Prior successful evidence covers representative browser engines and framework versions, not every peer combination, real Safari/mobile devices, arbitrary SSR ordering or complete WCAG conformance. See [compatibility matrix](COMPATIBILITY-MATRIX.md), [SSR and hydration](SSR-AND-HYDRATION.md), and [quality gates](QUALITY-GATES.md). Production readiness remains unconfirmed.

## Isolated release execution

Use the repository-only [release pipeline guide](RELEASE-PIPELINE.md) for read-only preflight, isolated locked installation, resumable QA and local package evidence. Production and publication remain separately blocked.
