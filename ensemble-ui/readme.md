# Ensemble UI

**One system. Many frameworks.**

Ensemble UI (EUI) is a framework-independent UI component library and design system developed by **ILECY**. It is built with Stencil, TypeScript and SCSS, with native Web Components at its foundation and generated integrations for Angular, React and Vue.

[Organization](https://github.com/Ensemble-UI) · [npm package](https://www.npmjs.com/package/@ilecy/ensemble-ui) · [Installation guide](installation.md) · [Component examples](docs/FRAMEWORK-USAGE-REFERENCE.md)

## Contents

- [Features](#features)
- [Install and use](#install-and-use)
- [Public package entry points](#public-package-entry-points)
- [Themes and design tokens](#themes-and-design-tokens)
- [Develop from source](#develop-from-source)
- [Source layout](#source-layout)
- [Development commands](#development-commands)
- [Testing and quality](#testing-and-quality)
- [Documentation](#documentation)
- [Contributing and releasing](#contributing-and-releasing)
- [License and credits](#license-and-credits)

## Features

- A single source of truth for native components and framework wrappers.
- Form inputs, selection controls, navigation, layout, feedback, calendars and date pickers, including Gregorian and Persian/Jalali support.
- Reusable icons in outline, solid, mini and micro variants, with a split loading architecture.
- Primitive, semantic and component design tokens, custom branding, light/dark/system schemes, scoped runtime themes and RTL support.
- Typed properties, custom events, public methods and slots.
- Optional Angular, React and Vue forms integrations, plus native form participation where documented.
- Versioned component metadata and framework-specific example recipes.
- Automated source, browser, framework, accessibility, compatibility and performance checks. These are quality measures, not a guarantee of universal browser or accessibility conformance.

## Install and use

Install the unified public package into your application:

```bash
npm install @ilecy/ensemble-ui
```

There is no need to install separate EUI packages for frameworks, themes, icons or styles. Your selected framework must already be installed in your application.

The declared supported ranges in the 1.0.0 source are:

| Environment | Range |
| --- | --- |
| Node.js | 20.19+ in the 20 line, 22.12+ in the 22 line, or 24+ |
| Angular core and forms | `^20.3.34` |
| React and React DOM | `^18 \|\| ^19` |
| Vue | `^3.5.42` |
| RxJS | `^7.8.0` for Angular integrations |

Choose versions also supported by your application's tooling. Optional peers are declared in the manifest; adapter dependencies can still bring in additional runtime packages. See [installation and migration](installation.md) for precise compatibility and setup notes.

### Native Web Components

Register the elements and load the styles once in your browser entry point:

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
```

Then use the component in HTML:

```html
<eui-button>Save</eui-button>
```

You can alternatively import the root browser entry for automatic registration or selectively import an individual element's `defineCustomElement` function. Choose one registration strategy per tag. Pass complex values as JavaScript properties, not serialized HTML attributes. See [native integration](docs/NATIVE-INTEGRATION.md).

### Angular

Use the precompiled standalone wrapper:

```ts
import { Component } from '@angular/core';
import { EuiButton } from '@ilecy/ensemble-ui/angular';

@Component({
  standalone: true,
  imports: [EuiButton],
  template: '<eui-button [disabled]="false">Save</eui-button>'
})
export class ExampleComponent {}
```

Include the EUI stylesheet in the global styles configuration of your Angular application alongside its own styles. If the builder requires a filesystem path, use:

```text
node_modules/@ilecy/ensemble-ui/dist/ensemble-ui/ensemble-ui.css
```

Generated wrappers register their own native elements; do not also initialize the loader for the same tags. Raw Angular Web Components are a separate alternative: register the loader before startup and use the appropriate `CUSTOM_ELEMENTS_SCHEMA`. See [Angular wrappers](docs/ANGULAR-WRAPPERS.md), [Angular Forms](docs/ANGULAR-FORMS.md) and [Angular packaging](ANGULAR-APF.md).

### React

```tsx
import { EuiButton } from '@ilecy/ensemble-ui/react';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  return <EuiButton>Save</EuiButton>;
}
```

Use the generated wrapper events (such as `onValueChange`) and their typed event detail. See [React Forms](docs/REACT-FORMS.md) for the optional `useEuiField` hook.

### Vue

```vue
<script setup lang="ts">
import { EuiButton } from '@ilecy/ensemble-ui/vue';
import '@ilecy/ensemble-ui/styles.css';
</script>

<template>
  <EuiButton>Save</EuiButton>
</template>
```

Use the documented wrapper events and explicit property bindings; do not assume every wrapper supports bare `v-model`. See [Vue Forms](docs/VUE-FORMS.md) for the optional composable.

## Public package entry points

These are import paths within **one npm package**, not additional installation commands.

| Import path | Purpose |
| --- | --- |
| `@ilecy/ensemble-ui` | Browser registration entry and core types. |
| `@ilecy/ensemble-ui/loader` | Explicit lazy custom-element registration. |
| `@ilecy/ensemble-ui/components/eui-button.js` | Individual native component and registration function; extensionless alias also supported. |
| `@ilecy/ensemble-ui/components` | Component types only. |
| `@ilecy/ensemble-ui/angular` | Angular standalone wrappers. |
| `@ilecy/ensemble-ui/react` | React wrappers. |
| `@ilecy/ensemble-ui/vue` | Vue wrappers. |
| `@ilecy/ensemble-ui/angular/forms` | Angular Forms integration. |
| `@ilecy/ensemble-ui/react/forms` | React controlled field integration. |
| `@ilecy/ensemble-ui/vue/forms` | Vue field integration. |
| `@ilecy/ensemble-ui/styles.css` | Global stylesheet, tokens and font references. |
| `@ilecy/ensemble-ui/theme` | Framework-independent runtime theme API. |
| `@ilecy/ensemble-ui/metadata` | Metadata types only. |
| `@ilecy/ensemble-ui/metadata/manifest.json` | Versioned component discovery and metadata. |

Legacy `dist/components` exports are retained for compatibility. Framework integrations use ESM; CommonJS is limited to the supported core and loader entries. For SSR, use the documented integration rather than assuming all registrations are server-safe.

## Themes and design tokens

The stylesheet supplies the shared visual foundation. The separate runtime theme API can apply reversible token overrides without registering components.

```ts
import { createThemeController } from '@ilecy/ensemble-ui/theme';

const theme = createThemeController(document.documentElement);
theme.setScheme('system');
theme.apply({
  '--eui-action-primary': '#42794e'
});

// Restore the controller-owned values when done:
// theme.dispose();
```

Create the controller in a browser after mounting, use one controller per target, and dispose it on teardown. Scope overrides to a mounted element where needed. See [runtime themes](docs/RUNTIME-THEMES.md), [color schemes](docs/COLOR-SCHEMES.md), [custom branding](docs/CUSTOM-BRANDING.md) and [token and style reference](docs/TOKEN-STYLE-REFERENCE.md).

## Develop from source

This section is for maintainers and contributors, not applications consuming the published package.

### 1. Set up a workspace

Use Node.js 22.12 or newer within the 22 line (recommended for this source setup), npm, Git and a terminal. The existing tooling expects checked-out repositories as **lowercase sibling directories**, even on case-sensitive systems. The playgrounds intentionally depend on the local library through `file:../ensemble-ui`. Clone the core and only the playgrounds you need. The core also builds by itself. Routine development commands skip absent sibling repositories and report them explicitly; complete-workspace release evidence and historical security-remediation workflows still require all five repositories.

```bash
mkdir ensemble-workspace
cd ensemble-workspace

git clone https://github.com/Ensemble-UI/Ensemble-ui.git ensemble-ui

# Optional: clone only the playgrounds you need.
git clone https://github.com/Ensemble-UI/Ensemble-angular.git ensemble-angular
git clone https://github.com/Ensemble-UI/Ensemble-angular-web.git ensemble-angular-web
git clone https://github.com/Ensemble-UI/Ensemble-react.git ensemble-react
git clone https://github.com/Ensemble-UI/Ensemble-vue.git ensemble-vue
```

For an existing checkout, keep the same sibling layout. Work on compatible revisions across repositories.

### 2. Install locked dependencies

For a fresh workspace, restore the committed lockfiles. The following example skips dependency lifecycle scripts; install any required browser binaries separately using the documented QA setup.

```bash
cd ensemble-ui
npm ci --ignore-scripts
cd ..

for app in ensemble-angular ensemble-angular-web ensemble-react ensemble-vue; do
  if [ -d "$app" ]; then
    (cd "$app" && npm ci --ignore-scripts) || break
  fi
done
```

On Windows, run the install command inside each repository separately. Do not reinstall working dependencies unnecessarily; avoid deleting lockfiles or bypassing peer checks to hide problems. The producer requires its reviewed Hubot Sans font in `src/fonts/`; the optional proprietary Yekan font is not distributed.

### 3. Build the library

```bash
cd ensemble-ui
npm run build
npm run pack:check
```

The full build checks prerequisites, verifies design tokens, CSS and accessibility source contracts, cleans generated output, generates assets, compiles the core and all framework wrappers, generates metadata, runs tooling and unit tests, and verifies the package.

### 4. Launch a playground

From the library directory, run the desired workflow (one at a time):

| Repository | Command |
| --- | --- |
| [Ensemble-angular](https://github.com/Ensemble-UI/Ensemble-angular) | `npm run dev:angular` |
| [Ensemble-angular-web](https://github.com/Ensemble-UI/Ensemble-angular-web) | `npm run dev:angular:web` |
| [Ensemble-react](https://github.com/Ensemble-UI/Ensemble-react) | `npm run dev:react` |
| [Ensemble-vue](https://github.com/Ensemble-UI/Ensemble-vue) | `npm run dev:vue` |

Open the local address printed by the development server. The Angular wrapper workflow synchronizes a physical package snapshot; Angular Web uses the local linked package and loader; React and Vue rebuild their relevant wrappers, refresh their local link and clear Vite dependency caches.

These are local source-debugging servers, not public production deployments. A playground requires its sibling core checkout; it does not fall back to the published package. An absent playground is skipped with a warning.

## Source layout

```text
ensemble-ui/
├── src/
│   ├── components/          Handwritten Stencil components and SCSS
│   ├── fonts/               Reviewed font assets
│   └── index.ts             Core source entry
├── packages/
│   ├── core/
│   │   ├── tokens/          Canonical token sources and generation inputs
│   │   ├── theme/           Theme runtime and generated token names
│   │   └── utils/           Shared value, styling and lifecycle helpers
│   ├── icons/               SVG sources and generated split registry
│   ├── framework-forms/     Handwritten React and Vue forms adapters
│   ├── react/               Generated React wrapper source
│   └── vue/                 Generated Vue wrapper source
├── angular-build/           Internal Angular APF compilation project
├── scripts/                 Build, generation, development and QA tooling
├── docs/                    Architecture, API and engineering references
├── licenses/                Third-party asset license texts
├── stencil.config.ts        Stencil compiler and output configuration
└── package.json              Public exports, commands and dependencies
```

Builds generate `dist/`, `dist-angular/`, `dist-react/`, `dist-vue/`, `loader/`, `www/` and other intermediate output. Do not hand-edit these files or generated framework wrappers. Make component changes in their core source, then regenerate the integrations through the build. Some of the source token and icon outputs are checked in; use the corresponding generators instead of editing them manually.

## Development commands

Run these commands from `ensemble-ui/`.

| Command | Purpose |
| --- | --- |
| `npm start` | Generate assets and run the Stencil development server. |
| `npm run build` | Full core and wrapper build, regression tests and package verification. |
| `npm run build:core` | Clean previous output, generate assets, compile core and metadata. |
| `npm run build:angular` | Build and verify Angular APF after core compilation. |
| `npm run build:react` | Compile and verify React adapters after core compilation. |
| `npm run build:vue` | Compile and verify Vue adapters after core compilation. |
| `npm run generate:assets` | Generate design tokens and icons. |
| `npm run tokens` / `npm run generate:icon` | Regenerate the selected asset registry. |
| `npm run generate:docs` | Regenerate metadata and generated documentation. |
| `npm run clean` | Remove generated library outputs. |
| `npm run sync:angular` / `npm run sync:react` / `npm run sync:vue` | Refresh the corresponding local playground package. |
| `npm run playground` | Launch the separate experimental local metadata playground after a build. |

The complete list is in `package.json`; source-only tooling notes are in the [core repository](https://github.com/Ensemble-UI/Ensemble-ui).

## Testing and quality

Start with a successful fresh build. Some tests depend on generated declarations, metadata and distribution artifacts.

| Command | Coverage |
| --- | --- |
| `npm run typecheck` | TypeScript source and generated type checking. |
| `npm run test:unit` | Shared utilities, component behavior and source contracts. |
| `npm run test:tooling` | Generators, packaging, framework tooling, metadata, licensing and compatibility. |
| `npm run test:qa:node` | Strict combined Node test runner. |
| `npm run verify:api` / `npm run audit:contracts` | Reviewed source and public contract comparisons. |
| `npm run verify:tokens` / `npm run verify:css` / `npm run verify:accessibility` | Static source checks. |
| `npm run verify:metadata` / `npm run check:examples:types` | Metadata and example consistency. |
| `npm run verify:package` / `npm run pack:check` | Export resolution and dry-run npm file inventory. |
| `npm run verify:browser-build` | Guard against stale compiled browser output. |
| `npm run test:browser:native` / `npm run test:browser:compiled` / `npm run test:browser:e2e` | Actual browser integration and representative workflows. |
| `npm run test:browser:matrix` | Chromium, Firefox and WebKit behavior matrix (requires configured Playwright and browsers). |
| `npm run test:framework:matrix` | Packed consumer compatibility matrix. |
| `npm run test:browser:a11y:matrix` | Automated accessibility cases. |
| `npm run audit:performance` / `npm run test:browser:performance` | Package and browser performance diagnostics. |
| `npm run verify:licenses` / `npm run audit:security` | Asset/notice integrity and online dependency audit. |

Optional browser suites need their documented browser binaries and environment setup. The full quality and visual comparison tools also require reviewed reference artifacts as documented in the source repository; routine builds and publishing do not require old release candidate folders. Do not update baselines simply to silence a regression. Record manual checks for keyboard navigation, zoom, contrast and assistive technologies where appropriate.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Installation and migration](installation.md) | Consumer setup, framework peers and registration. |
| [Framework usage](docs/FRAMEWORK-USAGE-REFERENCE.md) | Native and wrapper examples. |
| [Property reference](docs/PROPERTY-REFERENCE.md) | Public properties and types. |
| [Events and methods](docs/EVENT-METHOD-REFERENCE.md) | Events, details and asynchronous methods. |
| [Slots and composition](docs/SLOT-COMPOSITION-REFERENCE.md) | Component composition contracts. |
| [API conventions](docs/API-CONVENTIONS.md) | Shared public API design. |
| [Token and style reference](docs/TOKEN-STYLE-REFERENCE.md) | Design and styling contracts. |
| [Metadata consumer](docs/METADATA-CONSUMER.md) | Manifest, type catalog and recipes. |
| [Interactive playground](docs/INTERACTIVE-PLAYGROUND.md) | Experimental metadata playground. |
| [Compatibility policy](docs/COMPATIBILITY-POLICY.md) | Reviewed public contracts and version changes. |
| [SSR and hydration](docs/SSR-AND-HYDRATION.md) | Rendering integration boundaries. |
| [Overview](overview.md) | Source architecture and historical rationale. |

## Contributing and releasing

Keep behavior and styling in the shared core, use existing utilities, preserve component contracts and add meaningful regression coverage. Review the impact on all consumers, including the native Angular showcase. For bugs, include the EUI and framework versions, steps to reproduce, and expected versus actual behavior.

For authorized ILECY maintainers, after the changes are reviewed and tested:

1. Run the full build and the relevant consumer checks.
2. Select the appropriate semantic version, updating the changelog and compatibility/notice records when applicable.
3. From the producer directory run, for example:

   ```bash
   npm version patch --no-git-tag-version
   ```

   The existing version hook updates local link headers in the sibling showcase lockfiles that exist. Absent showcases are skipped. Commit changed lockfiles in their respective repositories. If dependencies changed, refresh the corresponding lockfiles deliberately before using the version hook.

4. Commit the reviewed source and confirm the intended npm identity and version.
5. Publish the exact reviewed version from `ensemble-ui/`:

   ```bash
   npm publish
   ```

The configured hooks verify producer licensing and online security, rebuild the unified package and verify its pack contents. The showcase tooling audit remains separate and its findings must not be hidden. For a local distributable tarball instead, use `npm pack`; it performs the prepack build but does not publish. No separate Angular/React/Vue packages are published.

## License and credits

The original Ensemble UI library is developed by ILECY and distributed under the [MIT License](LICENSE), whose existing copyright notice is dated 2024. Third-party code and assets retain their own licenses.

- [Third-party notices](THIRD-PARTY-NOTICES.md)
- [Heroicons MIT license](licenses/Heroicons-MIT.txt)
- [Hubot Sans OFL 1.1](licenses/Hubot-Sans-OFL-1.1.txt)

The published 1.0.0 icon set excludes seven held brand names (28 SVG variants), and proprietary Yekan font files are not included. Do not restore or redistribute excluded artwork or proprietary assets without a documented review. The library's MIT license does not replace third-party license conditions.

**Ensemble UI — an ILECY product.**
