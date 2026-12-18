# Vue Forms integration (EUI-9.06, v0.0.85)

The historical notes below describe their original releases. Phase 11 exercised VeeValidate and Vue hydration in representative profiles; the later fresh-client registration fix preserves native FormData. Final same-artifact acceptance remains open. See [current installation guidance](../installation.md) and [SSR boundaries](SSR-AND-HYDRATION.md).

The generated Vue wrappers remain the presentation and native registration layer. They expose existing Stencil properties and DOM events. The inspected output calls `defineContainer` without model arguments; bare `v-model` / `modelValue` / `update:modelValue` on these wrappers is not established. Do not silently enable a different value contract on all wrappers. The opt-in composable provides a controlled binding instead, with no external Forms dependency.

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { EuiInput } from '@ilecy/ensemble-ui/vue';
import { useEuiField } from '@ilecy/ensemble-ui/vue/forms';
import '@ilecy/ensemble-ui/styles.css';

const name = ref('');
const touched = ref(false);
const field = useEuiField('eui-input', () => ({
  value: name.value,
  onChange: value => { name.value = value; },
  onTouched: () => { touched.value = true; },
}));
const fieldProps = field.fieldProps;
function reset() { name.value = ''; touched.value = false; }
</script>
<template>
  <EuiInput v-bind="fieldProps" :ref="field.ref" />
  <button type="button" @click="field.focus()">Focus</button>
  <button type="button" @click="reset">Reset</button>
</template>
```

Call in setup (or an active effect scope); pass a getter, not a snapshot. Bind the computed props and ref to exactly one matching root. A top-level computed binding is automatically unwrapped in templates. A generated wrapper must expose its single native root through `$el`; a native custom-element ref also works. Wrong roots fail explicitly. Ref replacement and null detach dispose the previous listeners; scope disposal also handles unmount and late callbacks. Focus prefers public methods or the rendered enabled keyboard target, including Checkbox's open shadow root. `onTouched` reports focus leaving the field and its linked open popup, not every edit. Disabled state suppresses requests; readonly is respected by the shared event boundary. Model acceptance, dirty state, reset, validation and submission remain application-owned.

Eleven domain values match the React integration: Input/Textarea string, Dropdown/Autocomplete unknown (undefined converted to null for explicit empty selection), Chips unknown[], Datepicker Date|null, Checkbox string literals, Radio Group string|null, Slider normalized number, Toggle nonnegative integer index, Color Picker hex string. Use `shallowRef` for selected objects/arrays when original reference identity matters; replace the model or array rather than relying on deep mutation. Vue's own reactive proxies are not unwrapped or cloned by this adapter. Native serialization is separate from application models. A controlled third-party field can be connected through the getter and callbacks; actual VeeValidate execution is not certified. Do not combine independent value listeners that both update the same model unless intended.

## Build and verification

`build:vue` compiles the handwritten entry outside `packages/vue` into `dist-vue/forms` and verifies the four output files. `pack:check` checks the entry and shared helper publication; expected unique export targets increase by two (104 to 106 if the previous baseline is complete). Existing performance budgets are unchanged. Generated-output cleanup preserves the handwritten source. Vue showcase Vite keeps filesystem restrictions active, allowing only the existing workspace and linked font directory. No dependency or core runtime changes.

From `@ilecy/ensemble-ui`, run `npm run build`, `npm run pack:check`, `npm run sync:vue`, then `npm run test:vue:forms`. The last command requires the actual installed Vue showcase, current linked library and Puppeteer; it serves an isolated diagnostic page and exits nonzero on assertions or browser errors. It covers rendered controls including shadow roots, slots, object/callback/Date props, native FormData, actual Input and Dropdown interactions, canonical requests across eleven domains, reset, disabled and unmount cleanup. It is not part of customer setup. The normal showcase build remains `npm run build` in `ensemble-vue`. Run the retained React diagnostic as a regression check if it was not run after the v0.0.84 hotfix.

Source tests use stubbed Vue lifecycle APIs and the existing shared boundary tests. They are not actual Vue template or compiled browser evidence. Fresh compilation, real Vue browser behavior, older peer versions, SSR, independent tarball consumers and third-party forms-library compatibility require separate validation. The new fixture uses explicit bindings rather than changing the generated `v-model` contract.
