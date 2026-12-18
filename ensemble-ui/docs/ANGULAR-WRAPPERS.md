# EUI-9.03: Angular wrapper contracts (v0.0.82)

## Baseline and scope

The approved v0.0.81 user-supplied Chrome 157 report passed both native registration modes: 39 registrations, five representative contract groups, 12 form entries and no recorded browser errors per mode. The local static framework audit reported 39 wrappers per framework, no wrapper/declaration differences, and eight missing export conditions (six physical files) in Angular, Angular Forms and Vue. The original source version and evidence limitations are retained in `scripts/framework/baselines/local-v0.0.81-summary.json`. This release does not change Stencil runtime, CSS, component APIs, generated wrappers, generator configuration, dependencies, the existing accessibility suite or the native browser suite.

## Registration ownership

The standalone Angular generator imports each component's `defineCustomElement` from its published individual module and passes it to `ProxyCmp`. In the archived generator helper, `ProxyCmp` invokes this registration function, defines property accessors that forward to the host inside `NgZone.runOutsideAngular`, and defines method proxies with the host as receiver. The native custom-element definition also registers nested dependencies. These are source observations, not proof of fresh compiled Angular behavior.

Previously both Angular showcases also initialized `@ilecy/ensemble-ui/loader`. The wrapper showcase now uses only the generated standalone imports in its application configuration. The separate `ensemble-angular-web` showcase retains its lazy-loader setup unchanged. All observed EUI tag references in the wrapper showcase have corresponding imported wrapper names; no new blanket custom-element schema is added. A wrapper-only consumer should import its required standalone components and global stylesheet:

```ts
import { Component } from '@angular/core';
import { EuiButton, EuiInput } from '@ilecy/ensemble-ui/angular';

@Component({
  standalone: true,
  imports: [EuiButton, EuiInput],
  template: `<eui-input valueMode="controlled" [value]="text"
      (valueChange)="accept($event)" />
    <eui-button>Save</eui-button>`,
})
export class Example {
  text = '';
  accept(event: Event) { this.text = (event as CustomEvent<string>).detail; }
}
```

Configure `@ilecy/ensemble-ui/styles.css` as a global consumer style (the existing showcase uses the equivalent compiled file). No lazy-loader initializer is needed in this wrapper-only application. Mixed registration is not certified; custom-element constructors cannot be replaced within an existing registry. Use a fresh browser document when switching strategies. This changes showcase configuration, not the public package registration contract.

## Generated registration check

`audit:frameworks` now includes `angularRegistration`, checking the actual named import behind each `ProxyCmp` registration function. The expected imported name is `defineCustomElement`, from `@ilecy/ensemble-ui/components/<tag>.js`. Wrong module paths, wrong exported names, absent aliases and type-only imports are reported. The archived 39 wrappers pass this specific binding check; they still have the previously documented stale native-form property declarations. Existing wrapper and declaration comparisons remain unchanged.

The archived generator also declares Angular `EventEmitter` outputs. Its constructor does not visibly forward every DOM event into those emitters. Template event bindings can receive native DOM events independently of emitter subscriptions. We do not add another event bridge speculatively: that could duplicate template delivery. Direct subscriptions to wrapper emitter fields and automatic/zoneless change detection remain separate, unverified contracts. Use the documented template bindings and existing Forms adapter pending actual consumer evidence. No claim is made that every output emitter is functional independently of template bindings.

## Why the audit can report missing Angular/Vue outputs

`npm run build:core` calls `build:prepare`, which clears **all** previous compiled framework output directories, then regenerates native and wrapper source. `dev:react` builds only core and React; `dev:vue` builds only core and Vue. The reported missing Angular/Vue paths are consistent with a core + React development build, but the executed commands and filesystem history on the user's machine are not established. A completed full build would fail its final `verify:package` step if any of these targets were absent. This is not a reason to change export paths or weaken the verifier.

The new `buildOutputs` report separates explicit entrypoint presence into core, React, Vue and Angular (including Forms). Missing export conditions are kept individually, while file counts deduplicate shared import/default targets. It is not a freshness or compilation check. The existing `exportTargets` check still covers wildcard and legacy entry points, and remains authoritative for full export presence. If only Angular and Vue output files are missing from an otherwise valid current core build, the recovery stages are:

```powershell
npm run build:vue
npm run build:angular
npm run verify:package
```

For this release, prefer the complete build and `pack:check`; do not rerun `build:core`, `dev:react` or `dev:vue` between the build and the audit. Stage hints are informational, and malformed export configuration needs manual review rather than repeated builds. No changes were made to partial development build orchestration or the strict package verifier.

## Compiled Angular consumer test

The new `npm run test:angular:wrappers` command is independent of mandatory library tests. From `@ilecy/ensemble-ui`, after installing the existing dependencies of both projects:

```powershell
npm run build
npm run pack:check
npm run sync:angular
npm run test:angular:wrappers
```

The existing offline synchronization replaces the local EUI snapshot in `ensemble-angular/node_modules`; it does not install dependencies or change consumer lockfiles. The test command does not synchronize, install or rebuild the library. It checks full compiled source export presence, generated wrapper parity and native-import mapping, the installed snapshot's version and real Angular/RxJS peer resolution, and installed export targets. Then it executes the sibling consumer's Angular CLI with Karma/ChromeHeadless, using only `src/app/wrapper-contracts.spec.ts`. `CHROME_BIN` may be set explicitly; otherwise the runner attempts to reuse Puppeteer's executable and falls back to Karma's standard browser discovery.

The three consumer test cases exercise five actual wrapper imports, native constructor identity for Button and Input, slot projection, boolean updates, object/array and callback assignment, Date property and FormData, controlled text requests/acceptance/rejection, exactly-once template event payload and flags, silent model writes, validation/focus/clear method proxies, Dropdown opening/closing/reopening and selected object identity, and popup teardown. They explicitly run Angular change detection after model updates; automatic or zoneless change detection is not being certified. The diagnostic never manually dispatches a fake `valueChange` to simulate success: native input edits and actual option clicks generate events. It uses no `CUSTOM_ELEMENTS_SCHEMA`, lazy-loader initialization or test-only replacement wrapper.

The browser suite is not run here: the container lacks the Angular, Karma, Puppeteer and full Stencil dependencies. Syntax/transpilation and deterministic tooling tests are not equivalent to a consumer build. Test assertions should be evaluated on the user's fresh compiled snapshot; a failure is evidence for investigation, not justification to suppress the assertion. The existing Angular Forms specs are separate and will receive focused validation in EUI-9.04.

## Verification

- 65 tooling tests passed, including six new stage/registration regression groups; 587 registered unit tests: 584 passed, three Sass-dependent skips; 652 total registered, 649 passed, zero failures.
- Four source architecture checks pass (API, accessibility, CSS, tokens). The 39 archived Angular native-import aliases match; the archived output has no newer Angular Forms APF entrypoint and cannot pass the full distribution preflight. Full typecheck fails here on missing Node type definitions.
- No fresh Angular compile, runtime peer resolution in the real consumer, actual browser consumer result, production bundle, or SSR support is claimed. The user must verify the new showcase path locally. Existing Phase 8 budgets and source/runtime contracts are retained.
