# Package exports and generated typing (EUI-9.08, v0.0.87)

## Evidence and scope

The maintainer's v0.0.86 SSR report had 11/12 passing cases on Node 22.23.2. The Angular wrapper import failed with `ERR_MODULE_NOT_FOUND` while resolving `@ilecy/ensemble-ui` from `dist-angular/fesm2022/angular.mjs`. Angular Forms import succeeded. All six native probes and both React/Vue import and render probes succeeded. Seven cases across five entry families reported `MODULE_TYPELESS_PACKAGE_JSON`. React's representative server HTML omitted the model string in both renders; Vue serialized both model strings. This is not a framework hydration result. The native browser upgrade report was not supplied in the visible request. Keep that acceptance check open.

The archived APF manifest identifies its private intermediate package as `@ensemble-ui/angular-build`, with its own exports. Node package self-resolution from that scope cannot resolve the enclosing `@ilecy/ensemble-ui` package by name. This is distinct from an absent Angular peer. In the archived actual FESM bundle, all 39 native import specifiers failed resolution within the private scope; after removing that manifest, all 39 resolved, without modifying the FESM bytes. No Angular compiler or framework runtime execution was needed for this resolution-only experiment.

The older archived Stencil output also contains a machine-dependent `.stencil` declaration tree below `dist/types`. Its public declarations import shared types from `dist/packages`, but the archive only has JavaScript at those expected helper paths. The actual v0.0.79 inventory previously showed 42 machine-derived declaration paths. These observations refer to different builds; do not assume every current generated declaration is missing or that the two inventories have identical counts.

## Generated-output finalization

The normal complete build now invokes `scripts/build/finalize-package-layout.mjs` after each corresponding compiler stage. It never modifies Stencil components, handwritten Forms sources or generated wrapper source directories.

- Core: discover `.stencil` trees anywhere below `dist/types`, copy recognized `packages/core` and `packages/icons` declaration bytes to their canonical `dist/packages` locations, reject conflicting copies or unknown contents, and remove only the recognized generated temporary trees (including the unused generated `stencil.config.d.ts`). Refuse deletion if a retained declaration references a temporary tree. Require canonical shared `types.d.ts` and `enums.d.ts`. No hard-coded workstation path.
- ESM: mark `dist/ensemble-ui`, `dist/esm`, `dist/components`, `dist-react` and `dist-vue` with explicit generated `package.json` files containing `type: module`. Existing `dist/theme` already has that marker. Leave the root package and CJS output scope unchanged. Use an AST to normalize relative declaration specifiers for individual components and generated wrapper output. Rewrite known React/Vue package self-imports to the equivalent relative compiled file, because adding a nested package scope would otherwise hide the enclosing package self-reference. Preserve directives, external imports and other source text. Unsupported or missing rewritten targets fail the build.
- Loader: publish a byte-identical `loader/index.mjs` copied from Stencil's `loader/index.js`. Change only the `./loader` import/default conditions to that explicit ESM file; the `types` and `require` conditions are unchanged, and the original browser file remains. The public import name is unchanged. Record the reviewed export-target change in the API baseline. Do not globally set `type: module` or rename the legacy CJS files.
- Angular: once both compiled APF entries exist, remove the known private intermediate root/secondary package manifests. The root publication already owns both public APF exports. Preserve bundles, sourcemaps, declarations and the separate Forms entry. The generated private `sideEffects: false` annotation is no longer present on these nested manifests; do not replace it with a blanket root annotation that might incorrectly mark auto-registering native entries as side-effect-free. Review actual consumer builds and package/performance reports.

`verify:package` checks module markers, canonical types, absence of temporary declaration trees/private APF scopes, and equality of the old/new loader bytes. `pack:check` additionally requires those files to be included in the actual publication inventory. Public import names, component contracts and the expected 106 distinct export targets remain. The only reviewed target change is the loader ESM filename. The legacy direct `loader/index.js` path is still usable in a browser but is not the public Node ESM entry. Stencil watch mode alone does not run the complete distribution finalizers; build before package testing.

## Separate packed consumer

```powershell
npm run --silent test:package:consumer > package-consumer-087.json
```

This optional internal diagnostic creates an actual npm tarball without rebuilding, installs it in a new unrelated temporary directory (not a link or the existing Angular snapshot), checks the package inventory and bytes, and then runs native strict TypeScript probes under NodeNext and bundler resolution, a framework consumer TSX/TypeScript probe under bundler resolution, and all 12 DOM-free SSR cases. The native probe does not skip declaration checking; the framework probe uses `skipLibCheck` to avoid certifying third-party declaration internals while checking positive/negative assignments, Forms inference and representative React/Vue usage. It does not execute Angular template compilation or browser hydration.

The diagnostic pins direct framework packages and React type packages to the library lock versions. Transitive resolution is npm's, not a fully locked standalone consumer graph. Installation disables lifecycle scripts and is offline by default. A cold npm cache can cause an honest installation failure; if registry access is desired, explicitly run `npm run --silent test:package:consumer -- --online > package-consumer-087.json`. No changes to the library's lockfile or showcase dependencies; the temporary directory is deleted. The report retains errors and distinguishes completed checks. No warning suppression. The installed SSR cases must succeed without `MODULE_TYPELESS_PACKAGE_JSON` in stderr.

## Local preparation verification

Nine added tooling regression groups cover generated declaration relocation and conflicts, retained references, explicit module markers and loader identity, AST module rewriting, actual Node execution of representative relative wrapper imports, APF scope failure/recovery, invalid APF output and packed layout integrity. Full source and tooling suite: 694 registered, 691 passed, 0 failed, 3 Sass-dependent skips. Four architecture gates passed.

Controlled archive experiment: 32 declaration files relocated, one temporary config declaration discarded, 40 individual declaration files normalized, 78 React and 2 Vue archived generated files normalized. Actual npm tarball extraction outside the project: no `.stencil` paths, 32 canonical shared declarations, native strict NodeNext and bundler TypeScript probes passed (without skipLibCheck), and all six native SSR cases passed without module-type warnings. These are older generated runtime artifacts transformed by the new finalizer, not a fresh full 0.0.87 build. The archived bundle's 39 APF import paths were independently resolved before/after scope removal. The real Angular, React and Vue runtime packages are unavailable in this environment, so framework SSR, actual independent npm installation, fresh Stencil build and complete framework typechecking remain pending. Full source typecheck is blocked by missing Node type definitions. No claim that all package source maps or unrelated generated metadata are free of every machine-derived string.

## Maintainer acceptance

1. Complete `npm run typecheck`, `npm run build`, `npm run pack:check` and the ordinary browser accessibility suite. Do not run partial framework dev builds in between.
2. Collect `npm run --silent test:ssr > ssr-contracts-087.json` (expect 12/12) and `npm run --silent test:browser:upgrade > upgrade-contracts-087.json` (both modes).
3. Run the independent packed consumer diagnostic above. If cache availability prevents installation, keep that check pending and send the report; use the explicit online mode only if appropriate.
4. Synchronize and rerun Angular wrapper/Forms and React/Vue consumer browser tests; the compiled module layout changed, so previous browser results are not fresh evidence for this layout. Retain the Phase 8 package budgets and remeasure on the final Phase 9 review.

Customers continue to import the same public entries. No diagnostic infrastructure, build finalizer, SSR worker or temporary package installation is required in a customer application.
