# SSR, registration and hydration safety (EUI-9.07, v0.0.86)

## Accepted browser baseline

The maintainer supplied successful v0.0.85 compiled React and Vue contract reports in Chrome/157.0.8103.79: five completed groups each, eleven field boundaries, no browser errors. React used StrictMode and Vue used template refs/effect scope disposal. Both include representative native interactions and synthetic adapter-boundary events. They are retained verbatim as structured report objects in `scripts/framework/baselines/local-v0.0.85-summary.json`, with provenance and `freshnessVerified: false`. These are client-rendering results, not SSR or hydration evidence. The Angular and native acceptance reports remain valid for their respective tested scopes.

## Three different boundaries

1. **Server import:** evaluating a package entry in Node without DOM globals must not attempt browser registration or DOM access. Importing a wrapper does not establish that it can render on a server.
2. **Server rendering:** a framework can emit HTML containing EUI host tags and slot text. That is not equivalent to executing the Stencil component renderer on a server. Complex JavaScript values, event handlers, refs and browser state do not survive an HTML serialization boundary as live objects.
3. **Client upgrade/hydration:** the browser must define and render the custom element. The enclosing framework can also reconcile server markup with its client virtual tree. These processes have different owners and ordering constraints. `customElements.whenDefined()` only establishes registration; even a `hydrated` class is not proof of correct rendered DOM. Native upgrade is not React `hydrateRoot`, Vue SSR hydration, or Angular hydration.

The current Stencil configuration emits the lazy dist/loader and individual custom-element outputs; it does not configure a Stencil hydrate app/server renderer. The library does not claim that its internal native editor DOM is prerendered on the server. No framework-specific SSR runtime dependency or server-only registration mechanism is added in this release.

## Source and generated-output review

| Area | Source/archived evidence | Boundary |
| --- | --- | --- |
| Root entry | Archived ESM and CJS auto-registration bundles skip bootstrap without a document; diagnostic message emitted | Prefer explicit loader or individual entry rather than root side effects for controlled registration |
| Loader | Archived loader guards `typeof window === 'undefined'`; DOM-free call resolves without registration | Use a browser-only call when registration is wanted |
| Native components | Archived individual entrypoints import and their registration functions return safely with no registry | Component creation, public DOM methods, overlays, form internals and focus are browser work |
| Theme | `themeRuntime.ts` creates a Set/WeakSet at import; pure palette/typography helpers do not need a DOM | `createThemeController` requires a real target; create after mount and dispose with application lifecycle |
| Angular wrappers | Generated `ProxyCmp` calls the imported registration function when applying its class decorator | Node import probe includes Angular compiler for partial declarations; no Angular platform-server or hydration run |
| React wrappers | Generated client entry files call Stencil output-target `createComponent` with native definition functions | Runtime behavior belongs partly to installed output-target runtime; verify actual server import/render, not only the `use client` directive |
| React Forms | Handwritten hook selects passive effect in DOM-free context and uses ref callbacks to attach listeners | Actual server render must not invoke DOM refs/effects; no server field focus |
| Vue wrappers | Generated `defineContainer` calls receive native definition functions | Verify actual runtime rather than assuming constructor/ref behavior during SSR |
| Vue Forms | Composable uses computed properties, a watch, a current Vue scope and ref-owned attachment/disposal | Call inside setup/effect scope; no native element ref on server |

Source inspection found no new concrete import-time browser-global bug warranting a runtime change. Component methods and lifecycle hooks are browser-dependent by design. The archived generated modules are older than this source release, and third-party runtime implementations are not locally installed in the preparation environment. A direct Node self-reference import is not proof that Node, every bundler, or an independently installed tarball resolve the entry identically. Node's module-type warning on older generated JS is tracked for EUI-9.08; do not globally set `type: module` and accidentally break the existing CJS path.

## Consumer guidance (not new required customer infrastructure)

Use the existing normal imports in client-rendered apps. No diagnostic page, Puppeteer, SSR worker, shim or test command is required of customers.

For native markup served by a server, render ordinary EUI tags with supported primitive attributes/slot content. Do not generate Stencil's internal rendered nodes or fake its hydration markers. Keep a single registration owner for each document. The application can defer registration to its browser initialization or its post-hydration lifecycle:

```ts
if (typeof window !== 'undefined') {
    const { defineCustomElements } = await import('@ilecy/ensemble-ui/loader');
    await defineCustomElements(window);
    await customElements.whenDefined('eui-input');
}
```

This only establishes definition, not successful rendering. Check actual native editor readiness before calling methods. Initialize complex values as JavaScript properties after definition (preferably before inserting a newly created element):

```ts
const choice = document.createElement('eui-dropdown');
const country = { code: 'DE', name: 'Germany' };
choice.data = [country];
choice.displayField = 'name';
choice.value = country;
document.body.append(choice);
```

Execute the second example only on the browser, after that tag has been registered. Do not assume that assigning own properties to an unupgraded element will replay its setters, or that SSR HTML can carry a Date, function, array or object with its original identity. If the framework cannot safely reconcile its SSR markup with custom-element initialization, prefer a stable server/initial-client placeholder and load/mount the wrapper subtree only after the parent has hydrated. A native registration guard alone is not a framework hydration solution. Do not mix lazy loader registration with wrapper registration. Use the same initial accepted model for server and client where supported; keep theme controllers, native focus and popup operations in browser lifecycle boundaries. No new guarantee of replaying pre-hydration user input, pre-upgrade property assignment, stable generated IDs across SSR, or framework hydration order is made.

## New diagnostic 1: actual server import/render probes

After a complete build and package check, run:

```powershell
npm run --silent test:ssr > ssr-contracts-086.json
```

Twelve cases run in separate fresh Node child processes, using the public package specifiers and installed real dependencies, not fake `window` or `document`. Before/after each case verify `window`, `document`, `HTMLElement` and `customElements` are absent (Node may have `navigator`). Preserve child stdout/stderr in the report. Each case must return a single matching result and exit successfully within 30 seconds; strict unhandled rejection handling also catches late failures. A warning by itself is not a failure (e.g. archived root bootstrap message or module type warning), but it is visible in the report and warrants review. Case failures do not prevent subsequent cases from running.

| Cases | What is actually checked |
| --- | --- |
| `root-import`, `root-require` | Native root entrypoints and callable `setNonce` export (not invoking browser operations) |
| `loader-import`, `loader-require` | Loader imports and a server call without a window |
| `individual-components` | All 39 source tag modules via the public `.js` alias; two registration calls per tag (78 calls), no DOM globals |
| `theme` | Pure brand map and typography function export; explicit rejection of controller creation without a real element |
| `angular-import`, `angular-forms-import` | Real APF imports with `@angular/compiler` preloaded (a diagnostic requirement, not a new consumer requirement), representative wrapper/adapter exports |
| `react-import`, `vue-import` | Actual wrapper barrel and optional Forms exports |
| `react-server-render`, `vue-server-render` | Real React DOM server / Vue server renderer, generated Input + Button and the handwritten field binding, two different model values rendered separately. Assert both host tags and Button text, no invoked model callback and no other render's model text. Record server HTML and whether its primitive model string appeared, rather than silently treating omitted values as serialized. |

A successful report supports these representative cases on the installed Node/framework versions. It does not certify React Server Components, Next/Nuxt, Angular server rendering, request isolation for all components, true browser hydration, independent tarball installation or any full peer-version matrix. There is no Angular platform-server target in the current showcase. Angular imports are tested with its compiler specifically because this is raw Node execution of partial APF declarations, rather than an AOT consumer build. If the server tests fail, inspect their case-specific stderr; do not add a fake DOM or suppress runtime failures to pass them.

## New diagnostic 2: browser upgrade of pre-existing HTML

```powershell
npm run --silent test:browser:upgrade > upgrade-contracts-086.json
```

A loopback HTTP server serves the actual compiled distribution and a fixed HTML form with an unregistered Button, Input and Checkbox. Two fresh Chromium pages independently exercise the lazy loader and individual registration. The existing native registration helper checks all source tags, including stable repeated individual definitions. Four groups per mode:

- Before registration: existing hosts, primitive attributes and slot text; no EUI definitions yet.
- Upgrade: the same host objects remain in the document; native disabled Button and slot, Input accepted string, required attribute and FormData, Checkbox open-shadow role and accepted state; no initial Input value requests.
- After upgrade: enabling the Button, actual native Input edit and focus, exactly one domain event, silent external write.
- Client-only rich data: assign a Dropdown object and array after definition, check identity and displayed selection, wait for a visible two-option popup, remove the form and require the component to remove its own portal.

Report includes completed groups, failed stage/host diagnostics and page, console, HTTP and failed-request errors. The test removes the fixture on failure but never manually removes its portal. This is native custom-element upgrade of server-authored markup, not a React/Vue/Angular hydrate roundtrip. The approved native, accessibility, Angular and framework Forms suites remain unchanged and separate.

## Preparation-environment evidence and open limitations

- Reconstructed approved v0.0.85 including both earlier hotfixes. The archived distribution (older compiled files carried in v0.0.50) is **not** a fresh build of v0.0.85 or v0.0.86. Real Node v22.16.0 loaded its six native/theme groups successfully, including all 39 individual registration modules and 78 server registration calls. Archived root messages and module-type warnings were retained. All six framework groups were blocked by missing actual dependencies (`@angular/compiler`, React, Vue and/or their output-target runtimes). Neither mocked hooks nor archived modules establish current framework SSR compatibility.
- Local Chromium normal navigation is blocked by administrative policy. An intercepted page set via Playwright `set_content` with a base URL and actual archived compiled JS/CSS exercised the upgrade fixture. Both modes reached rendered hosts, identity, slot, Input value and FormData, then failed the required-attribute assertion: the old archive lacks the current `normalizeTextFieldAttributes` correction. An exploratory second run omitted only that assertion in the intercepted response (not the delivered fixture); both modes passed all four remaining groups without console/page errors. Current source normalizes empty required attributes to boolean true, and the delivered fresh-build diagnostic retains the required assertion. This exploratory result is not a full pass of the new diagnostic.
- Ten new tooling tests verify group inventory, no-DOM detection, native import and registration calls, Angular compiler ordering, markup validation/serialization reporting, child-output/error/deadline handling, mock-lifecycle server bindings and the static upgrade fixture. Actual server render and real browser upgrade remain local acceptance requirements.
- 685 source/tooling tests registered, 682 passed, zero failures, three existing Sass-dependent skips using the available Node/TypeScript source runner. All four architecture gates passed. Full typecheck fails here on missing Node definitions. No fresh Stencil build or actual framework SSR execution here. No CSS, component runtime, generated wrappers, Forms adapter implementation, dependency, peer range, exports or mandatory browser tests changed. EUI-9.08 owns export/declaration portability, including machine-specific paths, module-format warnings and independent package consumption. EUI-9.09 reviews fresh reports and outstanding hydration boundaries. The styled-host hydration defect remains separate Phase 11 investigation.

## v0.0.86 local evidence and v0.0.87 follow-up

The maintainer supplied a report with 11/12 Node cases passing; only Angular wrapper import failed resolving its package self-reference. React omitted primitive model strings in server markup and Vue preserved them. See [Package portability](PACKAGE-PORTABILITY.md) for the APF scope correction, explicit ESM boundaries and independent tarball diagnostic. The native upgrade report remains outstanding in the available evidence.

## Phase 11 update (v0.0.108)

The historical Phase 9 evidence above predates the 11.07 corrections. React generated wrappers now defer native registration to committed host refs; Vue generated wrappers register before fresh client-side host creation, but defer registration to mount during hydration and replay explicit initial properties. This distinction preserves native FormData in client-only Vue applications. Importing the React or Vue wrapper barrel no longer eagerly registers all custom elements. For raw custom elements use the explicit registration entries, but avoid premature registration of wrapper-owned SSR markup. The shared native-attribute helper excludes reserved `ref` and `key` attributes so framework-generated host attributes cannot overwrite Stencil callbacks. The packed consumer matrix exercises actual React and Vue hydration with selected locked and alternate framework versions. Historical profile passes predate the final Vue client-side correction; current consolidated same-package evidence is required by the source repository’s `docs/COMPATIBILITY-MATRIX.md`. Do not interpret these representative cases as universal SSR support, Angular hydration coverage or proof of arbitrary hydration ordering.
