# Local installation and integration

Build the library before consuming it:

```sh
cd ensemble-ui
npm ci
npm run build
npm run pack:check
```

In each sibling showcase, run `npm install` to refresh its local `file:../ensemble-ui` dependency and lockfile after package dependency changes. Then use the showcase's existing `npm run build` or development command. For an external local consumer, install a tarball created by `npm pack` in `ensemble-ui/`. The package is currently private and is not assumed to be available from a public registry.

## Native Web Components

```ts
import { defineCustomElements } from 'ensemble-ui/loader';
import 'ensemble-ui/styles.css';

await defineCustomElements(window);
```

Use `<eui-button>Save</eui-button>` in the HTML. For selective registration instead, import `defineCustomElement` from `ensemble-ui/components/eui-button.js` and call it. Use one registration approach per application where possible.

## Angular

Import standalone wrappers from `ensemble-ui/angular` as shown in [ANGULAR-APF.md](ANGULAR-APF.md). For direct Web Component integration, call `defineCustomElements` from `ensemble-ui/loader` during application initialization and use `CUSTOM_ELEMENTS_SCHEMA` where needed. Add `ensemble-ui/styles.css` to the application's global styles using the appropriate Angular build configuration (or the existing local CSS path in the showcase).

## React

```tsx
import { EuiButton } from 'ensemble-ui/react';
import 'ensemble-ui/styles.css';

export function Example() {
  return <EuiButton>Save</EuiButton>;
}
```

## Vue

```vue
<script setup lang="ts">
import { EuiButton } from 'ensemble-ui/vue';
import 'ensemble-ui/styles.css';
</script>

<template>
  <EuiButton>Save</EuiButton>
</template>
```

Optional controlled Forms bindings: [React Forms](docs/REACT-FORMS.md) and [Vue Forms](docs/VUE-FORMS.md). The Vue composable uses explicit `v-bind` and a template ref; bare `v-model` on the generated wrappers is not established.

The existing demos use Angular 20, React 19 and Vue 3. The peer dependency ranges in `package.json` express expected compatibility; a complete version-matrix test is still required before release.

## Server-rendered applications

Use the [SSR and hydration guidance](docs/SSR-AND-HYDRATION.md) to distinguish server imports, server-rendered host markup and client registration. Run registration, native methods, and theme-controller setup only in the appropriate browser lifecycle. If framework hydration is not verified for your environment, prefer client-only mounting of EUI subtrees after parent hydration. No additional testing infrastructure is required in a consumer application.
