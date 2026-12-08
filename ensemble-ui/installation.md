# Installation and migration

Ensemble UI is one Stencil library with native Web Components and generated Angular, React and Vue integrations. Choose one registration strategy per document. All examples below assume a client-rendered application with a bundler that handles CSS imports (Angular uses its global style configuration).

## 1. Prerequisites and distribution

The package is private during Overdrive. Do not assume a public registry release exists. The following are declared ranges, not a certification of every version combination. All listed framework peers are optional at the package level; the selected integration still needs its own framework runtime.

<!-- eui:compatibility:start -->
| Requirement | Declared package range | Consumer notes |
| --- | --- | --- |
| Node.js | `^20.19.0 \|\| ^22.12.0 \|\| >=24.0.0` | Use a version also supported by your application toolchain. |
| `@angular/core` | `^20.0.0` | Angular wrappers; align the Angular application packages. |
| `@angular/forms` | `^20.0.0` | Only needed for the Angular Forms integration. |
| `react` | `^18 \|\| ^19` | React wrappers and optional Forms hook. |
| `react-dom` | `^18 \|\| ^19` | React rendering; align with React. |
| `rxjs` | `^7.8.0` | Angular integration; share the application peer instance. |
| `vue` | `^3.4.38` | Vue wrappers and optional Forms composable. |
<!-- eui:compatibility:end -->

The repository consumer applications use Angular 20, React 19 and Vue 3.5. Phase 9 evidence covers specific local builds, not the complete peer matrix (including React 18 and minimum Vue). See the [Phase 9 review](docs/OVERDRIVE-PHASE-9-REPORT.md). The package also depends on the Stencil adapter runtimes; optional framework peers do not guarantee that unused framework packages will never be installed transitively.

### Build and install a local tarball

From the library directory `ensemble-ui/`:

```sh
npm ci
npm pack
```

`npm pack` invokes `prepack`, which runs the full build including all wrapper outputs and verification. It produces `ensemble-ui-<version>.tgz`. In your existing application directory install the resulting file, replacing the path and VERSION with the actual filename:

```sh
npm install /path/to/ensemble-ui-VERSION.tgz
```

Use a quoted path if it contains spaces. On Windows, use the actual Windows path. Repeat installation with the new tarball when upgrading; commit the consumer lockfile. Do not install the internal Angular build project or copy generated files into your application.

For maintainers working with the repository showcases, install dependencies in the library and relevant sibling app first. Run `npm run build` in the library, then `npm run pack:check`. Refresh the existing local file dependency when its dependency declarations change. Angular wrappers use a package snapshot (`npm run sync:angular`); React and Vue have `npm run sync:react` and `npm run sync:vue`. The native Angular app uses the loader. The documented `dev:angular`, `dev:angular:web`, `dev:react` and `dev:vue` npm scripts orchestrate these repository workflows; they are not required for external consumers. See [Angular APF](ANGULAR-APF.md) and [package portability](docs/PACKAGE-PORTABILITY.md).

## 2. Native Web Components

Use the lazy loader for general registration:

```ts
import { defineCustomElements } from 'ensemble-ui/loader';
import 'ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined('eui-button');
```

```html
<eui-button>Save</eui-button>
```

Or, for selective registration, use the individual custom element entry instead:

```ts
import { defineCustomElement } from 'ensemble-ui/components/eui-button.js';
import 'ensemble-ui/styles.css';

defineCustomElement();
await customElements.whenDefined('eui-button');
```

`ensemble-ui/components/eui-button` is the extensionless alias. Individual imports allow the bundler to include selected components and their dependencies; actual tree shaking depends on the consumer bundler and import graph. The root `ensemble-ui` entry auto-registers in browsers; do not combine it with the loader or individual wrapper registration without testing that mixed strategy. `ensemble-ui/components` is types-only; it is not a runtime barrel.

Assign arrays, objects, Dates and callbacks as JavaScript properties, before inserting a newly created element where initialization matters. A native attribute is not a JSON deserializer. Wait for rendering before calling public DOM methods; `whenDefined()` only guarantees registration, and `componentOnReady()` is specific to the lazy build. See [native contracts](docs/NATIVE-INTEGRATION.md) and [native forms](docs/NATIVE-FORMS.md).

## 3. Angular

Use the precompiled standalone wrappers. In your Angular application, add `ensemble-ui/styles.css` to the build target's global `styles` array in `angular.json` (alongside your own global stylesheet). Apply the same styles to any test target that renders components.

```json
{
  "styles": ["node_modules/ensemble-ui/dist/ensemble-ui/ensemble-ui.css", "src/styles.css"]
}
```

This explicit installed-file path is an alternative for Angular builders that expect filesystem paths; the public stylesheet export is preferred where the builder resolves package imports. Do not load both paths.

```ts
import { Component } from '@angular/core';
import { EuiButton } from 'ensemble-ui/angular';

@Component({
  standalone: true,
  imports: [EuiButton],
  template: `<eui-button [disabled]="false">Save</eui-button>`
})
export class ExampleComponent {}
```

Generated wrappers register their own native elements; no loader or `CUSTOM_ELEMENTS_SCHEMA` is necessary for the imported wrapper. For a raw Web Component application instead, register using the native loader before bootstrap and add `CUSTOM_ELEMENTS_SCHEMA` to the relevant standalone component or NgModule. Keep these strategies separate. Use property binding for booleans and complex values, not strings such as `disabled="true"` on typed wrappers.

Optional forms: import `EuiValueAccessor` from `ensemble-ui/angular/forms`, the corresponding Angular Forms module and the needed wrappers. Let the form own value and disabled state. See [Angular wrappers](docs/ANGULAR-WRAPPERS.md), [APF packaging](ANGULAR-APF.md) and [Angular Forms](docs/ANGULAR-FORMS.md).

## 4. React

```tsx
import { EuiButton } from 'ensemble-ui/react';
import 'ensemble-ui/styles.css';

export function Example() {
  return <EuiButton>Save</EuiButton>;
}
```

Do not initialize the loader alongside generated wrappers. Use `onValueChange` for the canonical value event and read `event.detail`. Optional `useEuiField` from `ensemble-ui/react/forms` binds controlled fields; do not overwrite its owned props or add a competing listener. See [React Forms](docs/REACT-FORMS.md).

## 5. Vue

```vue
<script setup lang="ts">
import { EuiButton } from 'ensemble-ui/vue';
import 'ensemble-ui/styles.css';
</script>

<template>
  <EuiButton>Save</EuiButton>
</template>
```

Do not initialize the loader alongside generated wrappers. Use `@valueChange` in an SFC and read its detail. Optional `useEuiField` from `ensemble-ui/vue/forms` uses explicit `v-bind` and a template ref. Bare `v-model` on the generated wrappers is not established. See [Vue Forms](docs/VUE-FORMS.md).

## 6. Shared styling, metadata and SSR

Include the global stylesheet once. Preserve the packaged font asset paths through the bundler; do not copy only the CSS into an unrelated directory. Use the public `ensemble-ui/theme` runtime for scoped overrides and color schemes, as described in [runtime themes](docs/RUNTIME-THEMES.md), [color schemes](docs/COLOR-SCHEMES.md) and [custom branding](docs/CUSTOM-BRANDING.md). `ensemble-ui/metadata` provides types only; `ensemble-ui/metadata/manifest.json` provides machine-readable metadata. It describes the API, not a browser registration module or a finished interactive documentation application. Use the JSON handling supported by your toolchain.

The root and loader have ESM/CommonJS entrypoints; wrapper and Forms runtime entries are ESM. Prefer the public exports over internal dist paths. The old dist component paths remain for compatibility, not new consumer guidance.

Server import, server host markup and client hydration are distinct. EUI does not provide a Stencil server renderer in this build. Register and invoke native methods or theme controllers only in the browser. Where framework hydration has not been verified, mount EUI subtrees client-side after the enclosing framework hydrates. Do not fabricate Stencil hydration markers or serialize complex props into HTML attributes. See [SSR and hydration](docs/SSR-AND-HYDRATION.md) for boundaries and examples. Full hydration and peer-version coverage remain future QA work.

## 7. Upgrade and migration

Start by saving the previous lockfile and reviewing the source repository’s `CHANGELOG.md` (not included in the tarball). Install the new package, rebuild the application, and use the canonical names in new code. Existing legacy declarations are retained; this table recommends migration rather than announcing removals or new deprecations. Historical migration notes describe their original releases; prefer current ownership and form contracts when they differ.

<!-- eui:migration:start -->
| Component(s) | Legacy API | Preferred API | Notes |
| --- | --- | --- | --- |
| `eui-radio-group` | `alignment` | `orientation` | Canonical orientation takes precedence when supplied. |
| `eui-radio-group` | `selected` | `value` | Null clears; empty string is a valid radio value. |
| `eui-tab` | `selectedTab` | `value` | Zero-based index; legacy selectedTab is initialization-only. |
| `eui-stepper` | `currentStep` | `value` | Zero-based index; steps.length denotes completion. Requests require acceptance in controlled mode. |
| `eui-paginator` | `defaultCurrentPage` | `value` | One-based page; use defaultValue for uncontrolled initialization. |
| `eui-dropdown`, `eui-datepicker` | `defaultValue` | `defaultSelection` | Legacy display string is not a domain selection. Datepicker requires Date or null. |
| `eui-input`, `eui-textarea` | `change`, `clear` | `valueChange` | String payload, including numeric text; clearing yields an empty string. |
| `eui-dropdown`, `eui-auto-complete` | `itemSelected` | `valueChange` | Selected domain item or null, not query text. |
| `eui-chips` | `itemSelected` | `valueChange` | Fresh selection array; legacy itemSelected is declared but not emitted. |
| `eui-radio-group`, `eui-color-picker` | `changed` | `valueChange` | Radio Group string or null; Color Picker confirmed hex string. |
| `eui-slider` | `change` | `valueChange` | Normalized number between 0 and 1, not a percentage. |
| `eui-toggle` | `valueChanged` | `valueChange` | Zero-based selection index. |
| `eui-tab` | `itemSelected` | `valueChange` | Zero-based tab index. |
| `eui-stepper` | `stepSelect` | `valueChange` | Requested zero-based index. |
| `eui-paginator` | `currentPage` | `valueChange` | One-based page number. |
| `eui-datepicker` | `dateChanged` | `valueChange` | Date or null on clear; legacy event does not emit null. |
<!-- eui:migration:end -->

The canonical event is `valueChange`; native uses `addEventListener('valueChange', handler)`, Angular uses `(valueChange)`, React uses `onValueChange`, and Vue SFC uses `@valueChange`. Read `event.detail`, not the event envelope or serialized FormData. Do not handle both legacy and canonical notifications for the same model. Checkbox retains its four string values (`'null'`, `'false'`, `'partial'`, `'true'`), not JS booleans or null. Radio Group can use actual null; Slider uses a 0–1 ratio. Tab records prefer lowercase `title` and `icon`; legacy `Title` and `Icon` remain accepted.

### Ownership and initialization

- Input, Textarea, Checkbox, Radio Group, Slider, Toggle, Tab and Paginator: initialize `valueMode="controlled"` and bind the accepted `value`, or seed uncontrolled state with `defaultValue`. Existing legacy behavior remains when neither new option is used.
- Stepper is request-only by default; opt into explicit uncontrolled mode or use `defaultValue` without a value. `steps.length` denotes completion.
- Dropdown and Datepicker: initialize `value` to a defined domain value (null is explicit empty) for controlled mode, or `defaultSelection` for uncontrolled mode. Datepicker uses a real Date, not a date string.
- Autocomplete, Chips and Color Picker: defined initial `value` selects controlled ownership; `defaultValue` seeds uncontrolled mode. Initialize asynchronous scalar selections with null, Chips with an empty array, and Color Picker with a valid hex string.
- Ownership is fixed at initialization. A controlled event is a request; the parent must write the accepted value back. Default props are not reset APIs. Replace arrays and objects rather than mutating them in place. Use the framework Forms adapter or form reset contract where applicable.

Use canonical `disabled`, `readonly` and `loading` where supported. Loading is not a universal interaction lock. Native boolean attributes use presence semantics, so remove a false attribute rather than assigning the string `"false"`. Component-owned `nativeAttrs` keys may take precedence over forwarded attributes. Use the documented methods (`setFocus`, `clearValue`, `open`, `close`, `validate`) only on components that expose them and after rendering; do not assume every field has every method.

Further migration details: [property names](docs/API-MIGRATION-0.0.18.md), [events](docs/API-MIGRATION-0.0.19.md), [ownership](docs/API-MIGRATION-0.0.20.md), [interaction flags](docs/API-MIGRATION-0.0.21.md), [validation](docs/API-MIGRATION-0.0.23.md), [public methods](docs/API-MIGRATION-0.0.24.md), [API conventions](docs/API-CONVENTIONS.md) and [component examples](docs/FRAMEWORK-USAGE-REFERENCE.md).

## 8. Troubleshooting and verification

| Symptom | Check |
| --- | --- |
| Unknown tag or missing wrapper export | Confirm the installed version, public import, correct registration owner and a complete package build. |
| Component defined but empty | Wait for actual render; inspect browser errors and runtime chunk requests. |
| Unstyled UI or missing fonts | Load the global stylesheet once and preserve relative asset URLs. |
| Angular duplicate registration or unknown element | Choose standalone wrapper imports or raw custom elements with loader/schema. Do not initialize both strategies. |
| Boolean flag behaves unexpectedly | Use a boolean property binding; HTML boolean attributes use presence. |
| Object selection or date fails | Pass a real domain value through a property, not JSON or a formatted date attribute. |
| Controlled value snaps back | Initialize ownership before mounting and accept the canonical event into the application model. |
| Forms reports the wrong value | Use the correct adapter and domain type; avoid competing listeners and distinguish FormData serialization. |
| Wrapper output missing after core build | Run the complete library build; core-only compilation does not produce all framework outputs. |
| SSR mismatch | Confirm the registration/hydration sequence; use client-only EUI mounting when necessary. |

For maintainers only, run `npm run verify:metadata` after a full build, `npm run pack:check` to inspect the existing tarball inventory, and `npm run test:package:consumer` to exercise a separately installed package using the existing consumer diagnostic. These are not customer installation steps. Static installation-reference checks verify the guide's declared ranges, named members, commands, package entries and local links; they do not compile framework templates, install dependencies or establish runtime compatibility.
