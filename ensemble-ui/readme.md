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
| `@ilecy/ensemble-ui` | Browser auto-registration entry (ESM and CommonJS) and core types |
| `@ilecy/ensemble-ui/loader` | Explicit `defineCustomElements` registration |
| `@ilecy/ensemble-ui/components/eui-button.js` | Individual custom element and registration function |
| `@ilecy/ensemble-ui/components/eui-button` | Extensionless alias for the same custom element |
| `@ilecy/ensemble-ui/components` | Core component types only |
| `@ilecy/ensemble-ui/styles.css` | Global styling, tokens and font references |
| `@ilecy/ensemble-ui/angular` | Precompiled Angular standalone wrappers |
| `@ilecy/ensemble-ui/react` | React wrappers |
| `@ilecy/ensemble-ui/vue` | Vue wrappers |
| `@ilecy/ensemble-ui/angular/forms`, `@ilecy/ensemble-ui/react/forms`, `@ilecy/ensemble-ui/vue/forms` | Optional framework Forms adapters |
| `@ilecy/ensemble-ui/theme` | Independent runtime theme API |
| `@ilecy/ensemble-ui/metadata` | Metadata types only |
| `@ilecy/ensemble-ui/metadata/manifest.json` | Generated JSON manifest |

Read the [metadata consumer contract](docs/METADATA-CONSUMER.md) for the versioned type catalog, structured example recipes and editor hints.

`@ilecy/ensemble-ui/dist/components` and its per-component paths remain compatible with generated React wrappers. Framework wrappers use ESM; CommonJS support is limited to the core and loader entry points. The adapters depend on their Stencil runtime packages, and their upstream dependencies may install React/Vue even for a consumer using only the core.

## Source layout

See [overview.md](overview.md). In the source repository, `scripts/README.md` documents the tooling. Component contracts, styling and behavior live in the core source. The adapters are generated from that source.

## Shared rendering utilities

Keep static class strings and Stencil class objects when they are the clearest option. Use `classNames()` from `packages/core/utils/helpers/classNames.ts` when joining dynamic string fragments or consumer classes. It skips missing and false fragments, splits on HTML whitespace, and deduplicates class tokens in their original order.

Use `parseStyleString(this.styleValue)` from `packages/core/utils/helpers/parseStyle.ts` for the existing `styleValue` string prop. It returns `undefined` for missing/empty input and a style object otherwise, preserves CSS custom property names and complex declaration values, and leaves value validation to the browser. This utility does not implement the full CSS cascade (including `!important` priority and duplicate fallback declarations); use stylesheets for those cases. Do not change existing `nativeAttrs` spread order or styling targets when adopting these helpers.

## Shared event utilities and icon colors

Use `isEventInside(event, host, overlay)` from `packages/core/utils/helpers/events.ts` during event dispatch to test whether an interaction belongs to a component or its detached overlays. Pass only elements owned by that component; optional overlay references are safe. Do not replace `event.currentTarget` with `event.target` when acting on the element that owns a listener. Existing public event names and payloads remain unchanged.

Monochrome icons follow inherited CSS `color` (or `--icon-color`), and filled icon shapes inherit the SVG fill so existing SVG-level overrides still work. Outline strokes and explicitly filled outline details use `currentColor`; the paint helper preserves literal multicolor artwork; the seven held brand names are excluded from 1.0.0. The internal icon paint helper processes trusted bundled SVG strings only.

## Releases

See `CHANGELOG.md` in the source repository for versioned changes.

Ensemble UI is an ILECY product, published as `@ilecy/ensemble-ui` on npm. Install with `npm install @ilecy/ensemble-ui` and follow [Installation and migration](installation.md) for your framework.

Maintainers work in the source repository. Use `npm ci --ignore-scripts` in a fresh checkout, use `npm version patch --no-git-tag-version` (or the appropriate minor/major version) from the `ensemble-ui` directory, then run `npm publish`. The version hook updates the showcase link headers, and the build refreshes the generated metadata guide. The publication hooks verify licensing and producer security, rebuild the unified package and check its contents. `npm pack` builds a local tarball. Showcase security findings remain visible in the workspace audit and are tracked separately. Keep [third-party notices](THIRD-PARTY-NOTICES.md) and the [compatibility policy](docs/COMPATIBILITY-POLICY.md) current. The internal Angular build project is never published separately.
