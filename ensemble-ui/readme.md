# Ensemble UI

A framework-independent design system built with Stencil, TypeScript and SCSS. The same Web Components power the Angular, React, Vue and native HTML integrations.

## Develop the library

Use Node.js 22.12+ (or another version allowed by `package.json`) and npm. Run the following from `ensemble-ui/`:

```sh
npm ci
npm run test:tooling
npm run test:unit
npm run build
npm run pack:check
```

The icon generator reads the SVGs already in `packages/icons/`. No sibling icon repository is required. The build generates design tokens, the icon registry, Web Components, metadata and framework wrappers. Do not hand-edit generated wrappers or files in `dist*/`.

| Command | Purpose |
| --- | --- |
| `npm start` | Generate assets and launch the Stencil development server |
| `npm run build` | Run tooling and unit tests, clean and build all outputs, then verify exports |
| `npm run build:core` | Generate assets, build Stencil and metadata (cleans previous outputs) |
| `npm run build:react` / `build:vue` / `build:angular` | Build the selected wrapper after the core build |
| `npm run clean` | Remove library-generated outputs only |
| `npm run test:tooling` | Run dependency-free tooling regression tests |
| `npm run test:unit` | Run TypeScript unit tests for shared library behavior |
| `npm run verify:package` | Verify existing build outputs and core module resolution |
| `npm run pack:check` | Verify outputs and npm's dry-run tarball contents without rebuilding |
| `npm run dev:angular` / `dev:angular:web` / `dev:react` / `dev:vue` | Build and start the corresponding sibling showcase |

## Consume the library

See [installation.md](installation.md) for local setup and import examples, and [ANGULAR-APF.md](ANGULAR-APF.md) for the Angular packaging flow.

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
| `ensemble-ui/metadata` | Metadata types only |
| `ensemble-ui/metadata/manifest.json` | Generated JSON manifest |

`ensemble-ui/dist/components` and its per-component paths remain compatible with generated React wrappers. Framework wrappers use ESM; CommonJS support is limited to the core and loader entry points. The adapters depend on their Stencil runtime packages, and their upstream dependencies may install React/Vue even for a consumer using only the core.

## Source layout

See [overview.md](overview.md). In the source repository, `scripts/README.md` documents the tooling. Component contracts, styling and behavior live in the core source. The adapters are generated from that source.

## Releases

See [CHANGELOG.md](CHANGELOG.md) for versioned changes.

The package stays private while under development. Local tarballs can be produced with `npm pack` (which runs a full build). `npm run pack:check` checks the existing output without producing a tarball. Keep the package version and lockfile synchronized; use semantic versioning and record breaking public API changes. Before public distribution, verify font and other asset redistribution rights, complete cross-framework installation tests and explicitly approve removal of `private: true`. Do not publish the internal Angular build project separately.
