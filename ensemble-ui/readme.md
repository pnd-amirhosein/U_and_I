# Ensemble UI

A framework-independent design system built with Stencil, TypeScript and SCSS. The same Web Components power the Angular, React, Vue and native HTML integrations.

## Develop the library

Use Node.js 22.12+ (or another version allowed by `package.json`) and npm. Run from `ensemble-ui/` in the complete repository. An existing working installation needs no reinstall. A source-only checkout needs its locked development dependencies and the single reviewed Hubot Sans font in `src/fonts/` before building. See `docs/PRODUCTION-READINESS.md` in the source repository.

```sh
npm run build
npm run pack:check
```

The icon generator reads the SVGs already in `packages/icons/`. No sibling icon repository is required. The build checks local tools and assets and verifies source tokens, CSS and accessibility before cleanup. It generates design tokens, the icon registry, Web Components, metadata and framework wrappers, then runs both regression suites against the new output before verifying package exports. Standalone test commands that consume generated metadata need a completed build. Do not hand-edit generated wrappers or files in `dist*/`.

| Command | Purpose |
| --- | --- |
| `npm start` | Generate assets and launch the Stencil development server |
| `npm run build` | Check prerequisites, clean and build all outputs, run both regression suites, verify exports |
| `npm run build:core` | Generate assets, build Stencil and metadata (cleans previous outputs) |
| `npm run build:react` / `build:vue` / `build:angular` | Build the selected wrapper after the core build |
| `npm run clean` | Remove library-generated outputs only |
| `npm run test:tooling` | Run tooling regression tests with installed developer dependencies and current generated outputs |
| `npm run test:unit` | Run TypeScript unit tests for shared library behavior |
| `npm run generate:examples` | Regenerate the framework usage guide from authored recipes |
| `npm run generate:docs` | Regenerate manifest, framework examples, installation tables and metadata consumer index |
| `npm run generate:installation` | Regenerate installation compatibility and migration tables |
| `npm run playground` | Start the experimental local metadata consumer (after build) |
| `npm run test:playground:browser` | Exercise actual compiled previews and interactive contracts in Chromium |
| `npm run check:examples:types` | Check native examples against existing packaged declarations |
| `npm run verify:package` | Verify existing build outputs and core module resolution |
| `npm run pack:check` | Verify outputs and npm's dry-run tarball contents without rebuilding |
| `npm run dev:angular` / `dev:angular:web` / `dev:react` / `dev:vue` | Build and start the corresponding sibling showcase |

See the [interactive playground guide](docs/INTERACTIVE-PLAYGROUND.md) for editing policies, local launch and browser verification. The playground is a frozen proof of concept for interactive metadata consumption, not a public documentation product. Its scripts remain repository-only developer tooling.

## Consume the library

See [installation.md](installation.md) for installation, compatibility, migration and troubleshooting, and [ANGULAR-APF.md](ANGULAR-APF.md) for the Angular packaging flow. The [framework usage reference](docs/FRAMEWORK-USAGE-REFERENCE.md) includes native, React, Angular and Vue examples for all 30 primary components, plus Forms, slots, methods and theming.

| Entry | Purpose |
| --- | --- |
| `ensemble-ui` | Browser auto-registration entry (ESM and CommonJS) and core types |
| `ensemble-ui/loader` | Explicit `defineCustomElements` registration |
| `ensemble-ui/components/eui-button.js` | Individual custom element and registration function |
| `ensemble-ui/components/eui-button` | Extensionless alias for the same custom element |
| `ensemble-ui/components` | Core component types only |
| `ensemble-ui/styles.css` | Global styling, tokens and font references |
| `ensemble-ui/angular` | Precompiled Angular standalone wrappers |
| `ensemble-ui/react` | React wrappers |
| `ensemble-ui/vue` | Vue wrappers |
| `ensemble-ui/angular/forms`, `ensemble-ui/react/forms`, `ensemble-ui/vue/forms` | Optional framework Forms adapters |
| `ensemble-ui/theme` | Independent runtime theme API |
| `ensemble-ui/metadata` | Metadata types only |
| `ensemble-ui/metadata/manifest.json` | Generated JSON manifest |

Read the [metadata consumer contract](docs/METADATA-CONSUMER.md) for the versioned type catalog, structured example recipes and editor hints.

`ensemble-ui/dist/components` and its per-component paths remain compatible with generated React wrappers. Framework wrappers use ESM; CommonJS support is limited to the core and loader entry points. The adapters depend on their Stencil runtime packages, and their upstream dependencies may install React/Vue even for a consumer using only the core.

## Source layout

See [overview.md](overview.md). In the source repository, `scripts/README.md` documents the tooling. Component contracts, styling and behavior live in the core source. The adapters are generated from that source.

## Shared rendering utilities

Keep static class strings and Stencil class objects when they are the clearest option. Use `classNames()` from `packages/core/utils/helpers/classNames.ts` when joining dynamic string fragments or consumer classes. It skips missing and false fragments, splits on HTML whitespace, and deduplicates class tokens in their original order.

Use `parseStyleString(this.styleValue)` from `packages/core/utils/helpers/parseStyle.ts` for the existing `styleValue` string prop. It returns `undefined` for missing/empty input and a style object otherwise, preserves CSS custom property names and complex declaration values, and leaves value validation to the browser. This utility does not implement the full CSS cascade (including `!important` priority and duplicate fallback declarations); use stylesheets for those cases. Do not change existing `nativeAttrs` spread order or styling targets when adopting these helpers.

## Shared event utilities and icon colors

Use `isEventInside(event, host, overlay)` from `packages/core/utils/helpers/events.ts` during event dispatch to test whether an interaction belongs to a component or its detached overlays. Pass only elements owned by that component; optional overlay references are safe. Do not replace `event.currentTarget` with `event.target` when acting on the element that owns a listener. Existing public event names and payloads remain unchanged.

Monochrome icons follow inherited CSS `color` (or `--icon-color`), and filled icon shapes inherit the SVG fill so existing SVG-level overrides still work. Outline strokes and explicitly filled outline details use `currentColor`; colored Angular, Figma, JavaScript, React, TypeScript and Vue logos keep their original paint. The internal icon paint helper processes trusted bundled SVG strings only.

## Releases

See `CHANGELOG.md` in the source repository for versioned changes.

The package stays private while under development. Current version 0.0.117 separates proprietary typography before preparing a private release candidate; it is not an accepted candidate or a production release. The source repository’s `docs/COMPATIBILITY-MATRIX.md` describes the evidence requirements; full same-artifact acceptance after the final Vue Forms correction is still outstanding. Local tarballs can be produced with `npm pack` (which runs a full build and package check). `npm run pack:check` checks the existing output without producing a tarball. `npm run audit:distribution` records reviewed pack composition and bundle provenance clues; the repository distribution policy is in `docs/DISTRIBUTION.md`. Keep the package version and lockfile synchronized; follow the [public compatibility policy](docs/COMPATIBILITY-POLICY.md) and record breaking public API changes. The [third-party notices](THIRD-PARTY-NOTICES.md) do not grant redistribution rights. `npm run audit:licenses` verifies the source inventory; `npm run verify:licenses` currently blocks release. The source repository’s `docs/DEPENDENCY-SECURITY.md` documents `npm run audit:dependencies`, the explicit network audit and the strict security gate. Before public distribution, verify font and other asset redistribution rights, complete cross-framework installation tests and explicitly approve removal of `private: true`. Do not publish the internal Angular build project separately.
