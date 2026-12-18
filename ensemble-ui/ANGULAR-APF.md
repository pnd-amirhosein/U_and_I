# Angular integration: precompiled APF subpath

`@ilecy/ensemble-ui/angular` is built before the npm package is published. Consumers do not generate or compile EUI wrapper source in their application.

## Maintainer build flow

1. Stencil builds the Web Components and writes the generated Angular standalone wrappers to `angular-build/src/generated/`.
2. `ng-packagr` compiles those generated wrappers in partial compilation mode and emits Angular Package Format artifacts to `dist-angular/`.
3. The root `@ilecy/ensemble-ui` package exports `./angular` from that precompiled output.
4. Only `dist-angular/` is included in the published package. `angular-build/` is build-only source and is never shipped.

The root build command performs the complete pipeline:

```bash
npm run build
```

The Angular APF stage can be run independently after a Stencil build:

```bash
npm run build:angular
```

A verification script fails the build if the FESM/declarations are missing, Angular partial metadata is absent, raw `.ts` source leaks into `dist-angular/`, or the root export points somewhere else.

## Consumer usage

Use the same local package or tarball as every other framework integration. See [installation.md](installation.md) for setup; public publication is not enabled yet.

Then import standalone wrappers from the precompiled Angular subpath:

```ts
import { Component } from '@angular/core';
import { EuiButton } from '@ilecy/ensemble-ui/angular';

@Component({
  standalone: true,
  imports: [EuiButton],
  template: `<eui-button size="md" variant="primary">Save</eui-button>`
})
export class ExampleComponent {}
```

No generated directives/components are written into the consumer project, and the consumer does not build EUI's Angular source.

## Package boundaries

- `angular-build/` — internal build project, not published.
- `dist-angular/` — precompiled Angular Package Format artifact, published.
- `dist/` / `loader/` — Stencil runtime artifacts, published as before.
- Angular and RxJS are optional peer dependencies of the root package so React/Vue consumers are not forced to install Angular.

## Optional Angular Forms entrypoint (v0.0.53)

`@ilecy/ensemble-ui/angular/forms` is an independent secondary APF entrypoint for `EuiValueAccessor` and `euiCheckboxRequired`. Import it only in Angular applications using FormsModule or ReactiveFormsModule. The primary `@ilecy/ensemble-ui/angular` entrypoint does not import Angular Forms. The APF build produces the forms declarations and FESM alongside the wrapper outputs; verification checks both. See [Angular forms](docs/ANGULAR-FORMS.md) for value contracts and the showcase.

### Local wrapper showcase (v0.0.55)

The Angular wrapper showcase consumes a regular package snapshot selected by npm’s offline publish file inventory rather than a live directory link. Synchronization does not run npm install; it reuses installed runtime packages individually and shares the consumer Angular/RxJS peers. Both projects need their dependencies installed first. Use `npm run dev:angular` or build and then run `npm run sync:angular` from `ensemble-ui` before starting the showcase. The synchronization verifies that Angular and RxJS resolve to the same physical packages from the application and both APF entrypoints. This is a local consumer workflow, not a change to the published Angular entrypoints.

### Registration ownership (v0.0.82)

Standalone generated wrappers register their own native elements; do not additionally initialize the lazy loader in a wrapper-only application. The native Angular showcase retains its loader. The focused consumer test and output-stage diagnostics are documented in [Angular wrappers](docs/ANGULAR-WRAPPERS.md).
