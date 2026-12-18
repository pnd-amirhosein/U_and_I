# Framework usage reference

EUI-10.07 | v0.0.95

One authored example recipe per primary component, rendered into four framework-specific snippets. Supporting Calendar registrations are documented through `eui-calendar`; they are not removed from the API. These examples are intended for an already configured browser application using the package exports below. The static verification checks source member names, slot names, recipe coverage, TypeScript syntax and generated parity, not framework template compilation or actual browser behavior. See the Phase 9 integration guides for independently exercised consumer contracts.

## Setup and registration

| Consumer | Registration | Styles |
| --- | --- | --- |
| Native | `defineCustomElements(window)` from `@ilecy/ensemble-ui/loader` (or individual component modules) | `import '@ilecy/ensemble-ui/styles.css'` in the bundler entry |
| React | Named wrappers from `@ilecy/ensemble-ui/react` | Global CSS import |
| Angular | Named standalone wrappers from `@ilecy/ensemble-ui/angular`, in the component `imports` array | Add `@ilecy/ensemble-ui/styles.css` to global consumer styles |
| Vue | Named wrappers from `@ilecy/ensemble-ui/vue` in a `<script setup lang="ts">` block | Global CSS import |

Use a single registration strategy per document. Do not initialize the lazy loader alongside generated wrappers. Native examples are TypeScript modules for a browser entry after `document.body` exists. Install EUI and the matching framework peers first. The `@ilecy/ensemble-ui/components` subpath is type-only; import `Components` using `import type`. In the calendar example, the runtime string is an existing enum member; the type assertion avoids a nonexistent runtime enum import from the types-only entry. The card example expects a local image at `/images/card.jpg` (replace with your own). React snippets are components to mount in your app, Angular snippets are standalone components to import or bootstrap, and Vue snippets are standalone SFCs.

## Value ownership and event payloads

Set complex properties (objects, arrays, callbacks, Dates) as DOM properties or framework bindings, not serialized HTML attributes. Initialize ownership before first render, and do not switch ownership on a mounted control. Controlled fields require the parent to accept `valueChange.detail`; uncontrolled fields own subsequent edits and use their initial default property. Native checkbox values are strings (`'false'`, `'true'`, `'partial'`, `'null'`), not booleans. Datepicker uses `defaultSelection` / `value` with actual Dates or null, and Dropdown uses `defaultSelection` / `value` with the selected item. Slider uses a 0–1 ratio, Toggle/Tab/Stepper use zero-based indices, and Paginator uses one-based pages. Chips emits arrays; replace references rather than mutating them. See `PROPERTY-REFERENCE.md` and `EVENT-METHOD-REFERENCE.md` for the precise per-component contract.

Native uses exact DOM event names, React uses `onValueChange`, Angular uses `(valueChange)`, and Vue uses `@valueChange`. Other events follow their declared case. In React, generated wrappers receive DOM custom events, not native input `event.target.value` values. Event callbacks below deliberately log requests for uncontrolled examples; use application state for real persistence. `eui-snackbar` is application-owned even in the basic example: dismissal writes `open = false`. Input is explicitly controlled. For React initial hydration and older framework versions, retain the Phase 11 compatibility follow-up; static examples do not certify every initial-value timing case.

## Form integration and validation

Use the canonical adapters for all eleven supported Forms fields. Do not attach independent handlers that compete with an adapter for the same accepted value.

### Native form

After native loader registration, use the rendered input's own `name`, `required` and accessible-name forwarding. The following demonstrates browser-native serialization of an uncontrolled text field:

```ts
const form = document.createElement('form');
const field = document.createElement('eui-input');
field.defaultValue = '';
field.valueMode = 'uncontrolled';
field.nativeAttrs = { name: 'username', required: true, 'aria-label': 'Username' };
const submit = document.createElement('button');
submit.type = 'submit';
submit.textContent = 'Save';
form.append(field, submit);
form.addEventListener('submit', event => {
  event.preventDefault();
  console.log(new FormData(form).get('username'));
});
document.body.append(form);
```

Native FormData is serialized form data, not the domain model for complex selections. See `NATIVE-FORMS.md` for compound controls and native validity, reset and fieldsets.

### React form field

```tsx
import { useState } from 'react';
import { EuiInput } from '@ilecy/ensemble-ui/react';
import { useEuiField } from '@ilecy/ensemble-ui/react/forms';

export function Profile() {
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const field = useEuiField('eui-input', {
    value: name, onChange: setName, onTouched: () => setTouched(true),
  });
  return <form onReset={event => {
    event.preventDefault(); setName(''); setTouched(false);
  }}>
    <EuiInput {...field.fieldProps} nativeAttrs={{ 'aria-label': 'Name' }}
      invalid={touched && !name} errorMessage="Enter a name" />
    <button type="button" onClick={() => void field.focus()}>Focus</button>
    <button type="reset">Reset</button>
  </form>;
}
```

### Angular reactive form field

```ts
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { EuiInput } from '@ilecy/ensemble-ui/angular';
import { EuiValueAccessor } from '@ilecy/ensemble-ui/angular/forms';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, EuiInput, EuiValueAccessor],
  template: `<eui-input [formControl]="name" [nativeAttrs]="attrs"
      [invalid]="name.touched && name.invalid" errorMessage="Enter a name"></eui-input>
    <button type="button" (click)="name.reset()">Reset</button>`,
})
export class Profile {
  name = new FormControl('', { nonNullable: true, validators: [Validators.required] });
  attrs = { 'aria-label': 'Name' };
}
```

### Vue form field

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { EuiInput } from '@ilecy/ensemble-ui/vue';
import { useEuiField } from '@ilecy/ensemble-ui/vue/forms';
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
  <EuiInput v-bind="fieldProps" :ref="field.ref" :nativeAttrs="{ 'aria-label': 'Name' }"
    :invalid="touched && !name" errorMessage="Enter a name" />
  <button type="button" @click="reset">Reset</button>
</template>
```

Use the computed props and ref together. Bare `v-model` on the generated wrappers is not an established contract. See `REACT-FORMS.md`, `ANGULAR-FORMS.md` and `VUE-FORMS.md` for adapter lifecycle, domain types, validation and reset. Actual third-party form-library certification is retained for Phase 11.

## Slots, methods and theming

Default slots carry text or consumer markup where explicitly documented. Named slots are native light-DOM children with `slot="..."`, including in React, Angular and Vue wrappers. Do not convert a native slot to a Vue template slot directive. See `SLOT-COMPOSITION-REFERENCE.md` for the composition rules.

For native lazy elements, wait for the element to be mounted and rendered, then call a documented async method; for example, on a connected `eui-input`, `await field.componentOnReady(); await field.setFocus();`. In individual registration mode, `componentOnReady()` is not guaranteed. React uses a native element ref or the form adapter `focus()`, Angular uses a wrapper method or native `ElementRef`, Vue uses the native element / wrapper `$el` or form adapter `focus()`. Never assume every component implements every method. See `EVENT-METHOD-REFERENCE.md` for signatures; imperative calls must occur after mount, and not in server rendering or during React render.

Scope a CSS hook to a host or application section, with the global EUI stylesheet installed:

```css
.project-panel eui-button {
  --eui-button-radius: 12px;
  --eui-button-primary-color: #6750a4;
}
```

Use the documented `@ilecy/ensemble-ui/theme` runtime controller for managed token overrides and disposal. See `TOKEN-STYLE-REFERENCE.md` for dark/light fallback relationships, scope, typography and RTL. Do not treat component-private measurement variables as customization hooks.

## Example verification

Run `npm run generate:examples` after editing `scripts/metadata/examples.json` or this guide's intro, then build metadata (`npm run metadata`) and run `npm run verify:metadata`. The source recipe is authoritative for the generated per-component snippets and the public manifest. After a complete build, `npm run check:examples:types` checks the native modules against the packaged declarations with TypeScript strict mode. Framework-specific template compilation and rendered interaction remain separate local checks. The four showcase apps are independent demonstrations, not imported into the package or required to generate these examples.
