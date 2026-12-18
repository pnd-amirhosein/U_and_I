# EUI-11.07: packed framework consumer matrix (0.0.105)

The original Phase 9 consumer diagnostics remain required and unchanged in scope. This mission adds real installed-tarball browser scenarios rather than linked-source substitutes. The existing 11-field adapter tests remain separate from the representative Input workflows introduced here.

## Version profiles

- `locked`: exact direct Angular, React, React DOM, Vue, RxJS and React types versions from the producer lockfile.
- `compatibility`: Angular core/common/compiler/forms/platform-browser 20.3.34, React/React DOM 18.3.1, React types 18.3.12 and React DOM types 18.3.1, Vue 3.5.42, locked RxJS.
- Both: React Hook Form 7.54.2, VeeValidate 4.14.7, Vue Router 4.5.1, Vite 8.2.0 and producer-locked TypeScript. These are deliberately selected direct versions, not a claim that every semver combination is supported. React 18.3.1 is an alternate supported version, not the 18.0.0 minimum. Transitive dependencies are resolved by npm, with installed dependency tree and lock digest recorded. No dependency changes in the library or showcases.

## Run

From a freshly built `@ilecy/ensemble-ui`, with the existing pinned Playwright 1.58.2 environment variables set:

```powershell
npm run --silent test:framework:matrix -- --profile=locked > framework-105-locked.json
npm run --silent test:framework:matrix -- --profile=compatibility > framework-105-compatibility.json
npm run --silent test:framework:matrix > framework-105.json
```

The first two commands are optional focused runs. The last runs both from the same artifact in order; it stops at the first failing profile. Default offline; if npm reports missing cache entries, rerun with `--online` only through an authorized network/registry. Example `npm run --silent test:framework:matrix -- --online > framework-105.json`. No browser downloads, no peer bypass flags, no npm install in repository, no prepack rebuild. Each consumer is created in an unrelated temporary directory, installs a real npm tarball, uses strict peer resolution, records exact installed direct versions and resolved dependency tree, verifies all packed bytes against producer before and after execution, and cleans up. Use a Node version compatible with EUI and Vite (e.g. the existing Node 22.23.x environment). Reports include the first error; missing dependencies or browser failures are not passes.

## Coverage per profile

- Six existing package checks: tarball/export inventory, independent installation, public metadata, strict NodeNext/bundler native declarations, framework bundler declarations.
- Twelve existing DOM-free SSR probes. Angular imports use compiler preloading, not Angular SSR.
- Four isolated Chromium contexts: Angular raw individual custom element + EuiValueAccessor; Angular generated wrapper + EuiValueAccessor; React wrapper with RHF useController, server rendering and hydrateRoot; Vue wrapper with VeeValidate useField, server rendering and createSSRApp mount.
- Thirty ordered browser checkpoints: all four initial host/editor/model values, real trusted edit, blur/touched, external model update, disabled editor, reset to server model and unmount; React/Vue additionally require original server host identity after hydration. Both reject browser errors and hydration warnings/recoverable errors. Real SSR markup produced by a fresh Node worker from the same component tree; not native upgrade alone. SSR markup may omit the initial React value, so check accepted client model after hydration rather than asserting SSR serialization. JIT Angular standalone runtime is representative, not a substitute for the existing Angular CLI AOT/Karma and full 11-field tests. No Angular SSR/hydration or exhaustive framework-version certification.

Full target: `passed: true`, `fullMatrix: true`, `sameArtifacts: true`, `summary: {profiles:2, fullMatrix:true, serverCases:24, packageChecks:12, browserCases:8, browserChecks:60, hydrationCases:4}`. Same packed byte digest across profiles. Single-profile results are explicitly incomplete. Existing visual baseline remains unchanged; run the comparison against 0.0.103 rather than replacing it. Prior accessibility matrix measurement correction for display:contents Slider is included and regression-tested without changing runtime or the overflow criteria.

## 0.0.105 correction history (carried forward in 0.0.106)

Maintainer runs established actual hydration issues and a Windows cleanup issue. Final source preserves deferred React commit-ref registration, Vue client-mount registration before host creation and deferred hydration registration with typed initial property replay, Vue diagnostic compile-time and context feature flags, hydration tracing, error logging, isolated Vite worker cleanup, explicit Stencil Vue output target in the compatibility consumer and the shared native attribute exclusions for ref/key (including compiled signature checks). The selected profiles passed during 11.07. The later Vue client-only Forms correction passed its targeted maintainer test in 11.10. A consolidated same-artifact run against the final corrected package is still required; historical results do not certify this version. No peer range was narrowed, and no browser warning or assertion was removed.
