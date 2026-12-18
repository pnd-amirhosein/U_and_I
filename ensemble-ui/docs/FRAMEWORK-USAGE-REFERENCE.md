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

## Component examples

### eui-auto-complete

Search and select. The callback returns suggestions; the accepted selection is not the query. Initial null is omitted for uncontrolled ownership.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-auto-complete");

const element = document.createElement("eui-auto-complete");
element.placeholder = "Search cities";
element.displayField = "name";
element.fetchSuggestions = async (query: string) => [{ name: "Berlin" }, { name: "Kassel" }].filter(city => city.name.toLowerCase().includes(query.toLowerCase()));
element.nativeAttrs = { "aria-label": "Search cities" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiAutoComplete } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const placeholder: Components.EuiAutoComplete["placeholder"] = "Search cities";
  const displayField: Components.EuiAutoComplete["displayField"] = "name";
  const fetchSuggestions: Components.EuiAutoComplete["fetchSuggestions"] = async (query: string) => [{ name: "Berlin" }, { name: "Kassel" }].filter(city => city.name.toLowerCase().includes(query.toLowerCase()));
  const nativeAttrs: Components.EuiAutoComplete["nativeAttrs"] = { "aria-label": "Search cities" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiAutoComplete
      placeholder={placeholder}
      displayField={displayField}
      fetchSuggestions={fetchSuggestions}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiAutoComplete } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiAutoComplete],
  template: `
    <eui-auto-complete
      [placeholder]="placeholder"
      [displayField]="displayField"
      [fetchSuggestions]="fetchSuggestions"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-auto-complete>
  `,
})
export class ExampleComponent {
  readonly placeholder: Components.EuiAutoComplete["placeholder"] = "Search cities";
  readonly displayField: Components.EuiAutoComplete["displayField"] = "name";
  readonly fetchSuggestions: Components.EuiAutoComplete["fetchSuggestions"] = async (query: string) => [{ name: "Berlin" }, { name: "Kassel" }].filter(city => city.name.toLowerCase().includes(query.toLowerCase()));
  readonly nativeAttrs: Components.EuiAutoComplete["nativeAttrs"] = { "aria-label": "Search cities" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiAutoComplete } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const placeholder: Components.EuiAutoComplete["placeholder"] = "Search cities";
const displayField: Components.EuiAutoComplete["displayField"] = "name";
const fetchSuggestions: Components.EuiAutoComplete["fetchSuggestions"] = async (query: string) => [{ name: "Berlin" }, { name: "Kassel" }].filter(city => city.name.toLowerCase().includes(query.toLowerCase()));
const nativeAttrs: Components.EuiAutoComplete["nativeAttrs"] = { "aria-label": "Search cities" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiAutoComplete
    :placeholder="placeholder"
    :displayField="displayField"
    :fetchSuggestions="fetchSuggestions"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-badge

Status badge. Choose a matching presentation for the slotted text.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-badge");

const element = document.createElement("eui-badge");
element.type = "text";
element.color = "success";
element.textContent = "Ready";
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiBadge } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const type: Components.EuiBadge["type"] = "text";
  const color: Components.EuiBadge["color"] = "success";
  return (
    <EuiBadge type={type} color={color}>Ready</EuiBadge>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiBadge } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiBadge],
  template: `
    <eui-badge [type]="type" [color]="color">Ready</eui-badge>
  `,
})
export class ExampleComponent {
  readonly type: Components.EuiBadge["type"] = "text";
  readonly color: Components.EuiBadge["color"] = "success";
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiBadge } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const type: Components.EuiBadge["type"] = "text";
const color: Components.EuiBadge["color"] = "success";
</script>

<template>
  <EuiBadge :type="type" :color="color">Ready</EuiBadge>
</template>
```

### eui-breadcrumb

Navigate a hierarchy. Each item has a numeric id and title; the itemClick detail is the activated record.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-breadcrumb");

const element = document.createElement("eui-breadcrumb");
element.data = [{ id: 1, title: "Home" }, { id: 2, title: "Projects" }];
element.addEventListener("itemClick", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiBreadcrumb } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiBreadcrumb["data"] = [{ id: 1, title: "Home" }, { id: 2, title: "Projects" }];
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiBreadcrumb data={data} onItemClick={handleEvent} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiBreadcrumb } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiBreadcrumb],
  template: `
    <eui-breadcrumb [data]="data" (itemClick)="handleEvent($event)"></eui-breadcrumb>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiBreadcrumb["data"] = [{ id: 1, title: "Home" }, { id: 2, title: "Projects" }];
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiBreadcrumb } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiBreadcrumb["data"] = [{ id: 1, title: "Home" }, { id: 2, title: "Projects" }];
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiBreadcrumb :data="data" @itemClick="handleEvent" />
</template>
```

### eui-button

Primary action. Use the native click event; keep interactive elements outside the button slot.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-button");

const element = document.createElement("eui-button");
element.variant = "primary";
element.size = "md";
element.nativeAttrs = { type: "button" };
element.textContent = "Save";
element.addEventListener("click", event => console.log(event));
document.body.append(element);
```

#### React (TSX)

```tsx
import type { MouseEvent } from 'react';
import { EuiButton } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const variant: Components.EuiButton["variant"] = "primary";
  const size: Components.EuiButton["size"] = "md";
  const nativeAttrs: Components.EuiButton["nativeAttrs"] = { type: "button" };
  const handleEvent = (event: MouseEvent) => { console.log(event); };
  return (
    <EuiButton variant={variant} size={size} nativeAttrs={nativeAttrs} onClick={handleEvent}>Save</EuiButton>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiButton } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiButton],
  template: `
    <eui-button
      [variant]="variant"
      [size]="size"
      [nativeAttrs]="nativeAttrs"
      (click)="handleEvent($event)"
    >Save</eui-button>
  `,
})
export class ExampleComponent {
  readonly variant: Components.EuiButton["variant"] = "primary";
  readonly size: Components.EuiButton["size"] = "md";
  readonly nativeAttrs: Components.EuiButton["nativeAttrs"] = { type: "button" };
  handleEvent(event: Event) { console.log(event); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiButton } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const variant: Components.EuiButton["variant"] = "primary";
const size: Components.EuiButton["size"] = "md";
const nativeAttrs: Components.EuiButton["nativeAttrs"] = { type: "button" };
function handleEvent(event: Event) { console.log(event); }
</script>

<template>
  <EuiButton :variant="variant" :size="size" :nativeAttrs="nativeAttrs" @click="handleEvent">Save</EuiButton>
</template>
```

### eui-calendar

Show a scheduled event. Use actual Date objects for the local calendar dates, not JSON attributes. The default Calendar navigation is application-independent.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-calendar");

const element = document.createElement("eui-calendar");
element.selectedDate = new Date(2026, 11, 8);
element.calendarEvents = [{ startDate: new Date(2026, 11, 8, 10), dueDate: new Date(2026, 11, 8, 11), title: "Planning" }];
element.calendarViewMode = "month" as Components.EuiCalendar["calendarViewMode"];
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiCalendar } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const selectedDate: Components.EuiCalendar["selectedDate"] = new Date(2026, 11, 8);
  const calendarEvents: Components.EuiCalendar["calendarEvents"] = [{ startDate: new Date(2026, 11, 8, 10), dueDate: new Date(2026, 11, 8, 11), title: "Planning" }];
  const calendarViewMode: Components.EuiCalendar["calendarViewMode"] = "month" as Components.EuiCalendar["calendarViewMode"];
  return (
    <EuiCalendar
      selectedDate={selectedDate}
      calendarEvents={calendarEvents}
      calendarViewMode={calendarViewMode}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiCalendar } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiCalendar],
  template: `
    <eui-calendar
      [selectedDate]="selectedDate"
      [calendarEvents]="calendarEvents"
      [calendarViewMode]="calendarViewMode"
    ></eui-calendar>
  `,
})
export class ExampleComponent {
  readonly selectedDate: Components.EuiCalendar["selectedDate"] = new Date(2026, 11, 8);
  readonly calendarEvents: Components.EuiCalendar["calendarEvents"] = [{ startDate: new Date(2026, 11, 8, 10), dueDate: new Date(2026, 11, 8, 11), title: "Planning" }];
  readonly calendarViewMode: Components.EuiCalendar["calendarViewMode"] = "month" as Components.EuiCalendar["calendarViewMode"];
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiCalendar } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const selectedDate: Components.EuiCalendar["selectedDate"] = new Date(2026, 11, 8);
const calendarEvents: Components.EuiCalendar["calendarEvents"] = [{ startDate: new Date(2026, 11, 8, 10), dueDate: new Date(2026, 11, 8, 11), title: "Planning" }];
const calendarViewMode: Components.EuiCalendar["calendarViewMode"] = "month" as Components.EuiCalendar["calendarViewMode"];
</script>

<template>
  <EuiCalendar
    :selectedDate="selectedDate"
    :calendarEvents="calendarEvents"
    :calendarViewMode="calendarViewMode"
   />
</template>
```

### eui-card

Compose a card. Supply an application-owned image and a .content wrapper for the body.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-card");

const element = document.createElement("eui-card");
element.img = "/images/card.jpg";
element.mode = "classic";
const child1 = document.createElement("div");
child1.setAttribute("class", "content");
const child2 = document.createElement("p");
child2.textContent = "Project overview";
child1.append(child2);
element.append(child1);
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiCard } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const img: Components.EuiCard["img"] = "/images/card.jpg";
  const mode: Components.EuiCard["mode"] = "classic";
  return (
    <EuiCard img={img} mode={mode}>
      <div className="content">
        <p>Project overview</p>
      </div>
    </EuiCard>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiCard } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiCard],
  template: `
    <eui-card [img]="img" [mode]="mode">
      <div class="content">
        <p>Project overview</p>
      </div>
    </eui-card>
  `,
})
export class ExampleComponent {
  readonly img: Components.EuiCard["img"] = "/images/card.jpg";
  readonly mode: Components.EuiCard["mode"] = "classic";
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiCard } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const img: Components.EuiCard["img"] = "/images/card.jpg";
const mode: Components.EuiCard["mode"] = "classic";
</script>

<template>
  <EuiCard :img="img" :mode="mode">
    <div class="content">
      <p>Project overview</p>
    </div>
  </EuiCard>
</template>
```

### eui-checkbox

Uncontrolled consent. Checkbox values are string states; limiting states to false and true produces a binary control.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-checkbox");

const element = document.createElement("eui-checkbox");
element.defaultValue = "false";
element.states = ["false", "true"];
element.valueMode = "uncontrolled";
element.textContent = "Accept terms";
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiCheckbox } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultValue: Components.EuiCheckbox["defaultValue"] = "false";
  const states: Components.EuiCheckbox["states"] = ["false", "true"];
  const valueMode: Components.EuiCheckbox["valueMode"] = "uncontrolled";
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiCheckbox
      defaultValue={defaultValue}
      states={states}
      valueMode={valueMode}
      onValueChange={handleEvent}
    >Accept terms</EuiCheckbox>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiCheckbox } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiCheckbox],
  template: `
    <eui-checkbox
      [defaultValue]="defaultValue"
      [states]="states"
      [valueMode]="valueMode"
      (valueChange)="handleEvent($event)"
    >Accept terms</eui-checkbox>
  `,
})
export class ExampleComponent {
  readonly defaultValue: Components.EuiCheckbox["defaultValue"] = "false";
  readonly states: Components.EuiCheckbox["states"] = ["false", "true"];
  readonly valueMode: Components.EuiCheckbox["valueMode"] = "uncontrolled";
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiCheckbox } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultValue: Components.EuiCheckbox["defaultValue"] = "false";
const states: Components.EuiCheckbox["states"] = ["false", "true"];
const valueMode: Components.EuiCheckbox["valueMode"] = "uncontrolled";
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiCheckbox
    :defaultValue="defaultValue"
    :states="states"
    :valueMode="valueMode"
    @valueChange="handleEvent"
  >Accept terms</EuiCheckbox>
</template>
```

### eui-chips

Select multiple options. Pass arrays as properties and listen to valueChange for the replacement selection.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-chips");

const element = document.createElement("eui-chips");
element.data = [{ name: "Design" }, { name: "Engineering" }];
element.displayField = "name";
element.defaultValue = [];
element.nativeAttrs = { "aria-label": "Teams" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiChips } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiChips["data"] = [{ name: "Design" }, { name: "Engineering" }];
  const displayField: Components.EuiChips["displayField"] = "name";
  const defaultValue: Components.EuiChips["defaultValue"] = [];
  const nativeAttrs: Components.EuiChips["nativeAttrs"] = { "aria-label": "Teams" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiChips
      data={data}
      displayField={displayField}
      defaultValue={defaultValue}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiChips } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiChips],
  template: `
    <eui-chips
      [data]="data"
      [displayField]="displayField"
      [defaultValue]="defaultValue"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-chips>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiChips["data"] = [{ name: "Design" }, { name: "Engineering" }];
  readonly displayField: Components.EuiChips["displayField"] = "name";
  readonly defaultValue: Components.EuiChips["defaultValue"] = [];
  readonly nativeAttrs: Components.EuiChips["nativeAttrs"] = { "aria-label": "Teams" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiChips } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiChips["data"] = [{ name: "Design" }, { name: "Engineering" }];
const displayField: Components.EuiChips["displayField"] = "name";
const defaultValue: Components.EuiChips["defaultValue"] = [];
const nativeAttrs: Components.EuiChips["nativeAttrs"] = { "aria-label": "Teams" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiChips
    :data="data"
    :displayField="displayField"
    :defaultValue="defaultValue"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-color-picker

Pick a color. The initial hex is uncontrolled; only confirmed values are emitted.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-color-picker");

const element = document.createElement("eui-color-picker");
element.defaultValue = "#6750A4";
element.nativeAttrs = { "aria-label": "Accent color" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiColorPicker } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultValue: Components.EuiColorPicker["defaultValue"] = "#6750A4";
  const nativeAttrs: Components.EuiColorPicker["nativeAttrs"] = { "aria-label": "Accent color" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiColorPicker defaultValue={defaultValue} nativeAttrs={nativeAttrs} onValueChange={handleEvent} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiColorPicker } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiColorPicker],
  template: `
    <eui-color-picker
      [defaultValue]="defaultValue"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-color-picker>
  `,
})
export class ExampleComponent {
  readonly defaultValue: Components.EuiColorPicker["defaultValue"] = "#6750A4";
  readonly nativeAttrs: Components.EuiColorPicker["nativeAttrs"] = { "aria-label": "Accent color" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiColorPicker } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultValue: Components.EuiColorPicker["defaultValue"] = "#6750A4";
const nativeAttrs: Components.EuiColorPicker["nativeAttrs"] = { "aria-label": "Accent color" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiColorPicker :defaultValue="defaultValue" :nativeAttrs="nativeAttrs" @valueChange="handleEvent" />
</template>
```

### eui-datepicker

Choose a local date. Use defaultSelection for uncontrolled Date selection, not the legacy defaultValue string.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-datepicker");

const element = document.createElement("eui-datepicker");
element.defaultSelection = new Date(2026, 11, 8);
element.nativeAttrs = { "aria-label": "Start date" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiDatepicker } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultSelection: Components.EuiDatepicker["defaultSelection"] = new Date(2026, 11, 8);
  const nativeAttrs: Components.EuiDatepicker["nativeAttrs"] = { "aria-label": "Start date" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiDatepicker
      defaultSelection={defaultSelection}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiDatepicker } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiDatepicker],
  template: `
    <eui-datepicker
      [defaultSelection]="defaultSelection"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-datepicker>
  `,
})
export class ExampleComponent {
  readonly defaultSelection: Components.EuiDatepicker["defaultSelection"] = new Date(2026, 11, 8);
  readonly nativeAttrs: Components.EuiDatepicker["nativeAttrs"] = { "aria-label": "Start date" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiDatepicker } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultSelection: Components.EuiDatepicker["defaultSelection"] = new Date(2026, 11, 8);
const nativeAttrs: Components.EuiDatepicker["nativeAttrs"] = { "aria-label": "Start date" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiDatepicker
    :defaultSelection="defaultSelection"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-dialogue

Compose an inline message. Dialogue is an inline panel; the application owns footer actions and any modal behavior.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-dialogue");

const element = document.createElement("eui-dialogue");
element.headerMessage = "Project saved";
element.variant = "success";
const child1 = document.createElement("p");
child1.setAttribute("slot", "body");
child1.textContent = "Your changes are ready.";
const child2 = document.createElement("span");
child2.setAttribute("slot", "footer");
child2.textContent = "All changes synced.";
element.append(child1, child2);
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiDialogue } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const headerMessage: Components.EuiDialogue["headerMessage"] = "Project saved";
  const variant: Components.EuiDialogue["variant"] = "success";
  return (
    <EuiDialogue headerMessage={headerMessage} variant={variant}>
      <p slot="body">Your changes are ready.</p>
      <span slot="footer">All changes synced.</span>
    </EuiDialogue>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiDialogue } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiDialogue],
  template: `
    <eui-dialogue [headerMessage]="headerMessage" [variant]="variant">
      <p slot="body">Your changes are ready.</p>
      <span slot="footer">All changes synced.</span>
    </eui-dialogue>
  `,
})
export class ExampleComponent {
  readonly headerMessage: Components.EuiDialogue["headerMessage"] = "Project saved";
  readonly variant: Components.EuiDialogue["variant"] = "success";
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiDialogue } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const headerMessage: Components.EuiDialogue["headerMessage"] = "Project saved";
const variant: Components.EuiDialogue["variant"] = "success";
</script>

<template>
  <EuiDialogue :headerMessage="headerMessage" :variant="variant">
    <p slot="body">Your changes are ready.</p>
    <span slot="footer">All changes synced.</span>
  </EuiDialogue>
</template>
```

### eui-dropdown

Choose an object. Use defaultSelection for uncontrolled ownership and displayField for the visible name.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-dropdown");

const element = document.createElement("eui-dropdown");
element.data = [{ code: "DE", name: "Germany" }, { code: "FR", name: "France" }];
element.displayField = "name";
element.defaultSelection = null;
element.nativeAttrs = { "aria-label": "Country" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiDropdown } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiDropdown["data"] = [{ code: "DE", name: "Germany" }, { code: "FR", name: "France" }];
  const displayField: Components.EuiDropdown["displayField"] = "name";
  const defaultSelection: Components.EuiDropdown["defaultSelection"] = null;
  const nativeAttrs: Components.EuiDropdown["nativeAttrs"] = { "aria-label": "Country" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiDropdown
      data={data}
      displayField={displayField}
      defaultSelection={defaultSelection}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiDropdown } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiDropdown],
  template: `
    <eui-dropdown
      [data]="data"
      [displayField]="displayField"
      [defaultSelection]="defaultSelection"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-dropdown>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiDropdown["data"] = [{ code: "DE", name: "Germany" }, { code: "FR", name: "France" }];
  readonly displayField: Components.EuiDropdown["displayField"] = "name";
  readonly defaultSelection: Components.EuiDropdown["defaultSelection"] = null;
  readonly nativeAttrs: Components.EuiDropdown["nativeAttrs"] = { "aria-label": "Country" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiDropdown } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiDropdown["data"] = [{ code: "DE", name: "Germany" }, { code: "FR", name: "France" }];
const displayField: Components.EuiDropdown["displayField"] = "name";
const defaultSelection: Components.EuiDropdown["defaultSelection"] = null;
const nativeAttrs: Components.EuiDropdown["nativeAttrs"] = { "aria-label": "Country" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiDropdown
    :data="data"
    :displayField="displayField"
    :defaultSelection="defaultSelection"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-empty-state

Handle an empty list. The component renders the action button from primaryAction; the app handles primaryClick.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-empty-state");

const element = document.createElement("eui-empty-state");
element.icon = "inbox";
element.primaryAction = "Create project";
element.textContent = "No projects yet.";
element.addEventListener("primaryClick", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiEmptyState } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const icon: Components.EuiEmptyState["icon"] = "inbox";
  const primaryAction: Components.EuiEmptyState["primaryAction"] = "Create project";
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiEmptyState icon={icon} primaryAction={primaryAction} onPrimaryClick={handleEvent}>No projects yet.</EuiEmptyState>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiEmptyState } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiEmptyState],
  template: `
    <eui-empty-state [icon]="icon" [primaryAction]="primaryAction" (primaryClick)="handleEvent($event)">No projects yet.</eui-empty-state>
  `,
})
export class ExampleComponent {
  readonly icon: Components.EuiEmptyState["icon"] = "inbox";
  readonly primaryAction: Components.EuiEmptyState["primaryAction"] = "Create project";
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiEmptyState } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const icon: Components.EuiEmptyState["icon"] = "inbox";
const primaryAction: Components.EuiEmptyState["primaryAction"] = "Create project";
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiEmptyState :icon="icon" :primaryAction="primaryAction" @primaryClick="handleEvent">No projects yet.</EuiEmptyState>
</template>
```

### eui-feed

Display activity. Feed records currently use capitalized Title and lowercase description.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-feed");

const element = document.createElement("eui-feed");
element.data = [{ Title: "Build completed", description: "CI pipeline", icon: "check" }];
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiFeed } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiFeed["data"] = [{ Title: "Build completed", description: "CI pipeline", icon: "check" }];
  return (
    <EuiFeed data={data} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiFeed } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiFeed],
  template: `
    <eui-feed [data]="data"></eui-feed>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiFeed["data"] = [{ Title: "Build completed", description: "CI pipeline", icon: "check" }];
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiFeed } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiFeed["data"] = [{ Title: "Build completed", description: "CI pipeline", icon: "check" }];
</script>

<template>
  <EuiFeed :data="data" />
</template>
```

### eui-icon

Display an icon. Decorative icon; place it beside visible text in the application. Use a supported name and type.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-icon");

const element = document.createElement("eui-icon");
element.name = "check";
element.type = "outline";
element.setAttribute("aria-hidden", "true");
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiIcon } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const name: Components.EuiIcon["name"] = "check";
  const type: Components.EuiIcon["type"] = "outline";
  return (
    <EuiIcon name={name} type={type} aria-hidden="true" />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiIcon } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiIcon],
  template: `
    <eui-icon [name]="name" [type]="type" aria-hidden="true"></eui-icon>
  `,
})
export class ExampleComponent {
  readonly name: Components.EuiIcon["name"] = "check";
  readonly type: Components.EuiIcon["type"] = "outline";
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiIcon } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const name: Components.EuiIcon["name"] = "check";
const type: Components.EuiIcon["type"] = "outline";
</script>

<template>
  <EuiIcon :name="name" :type="type" aria-hidden="true" />
</template>
```

### eui-input

Controlled text field. The owner accepts valueChange.detail; a programmatic write does not emit a new user request.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-input");

const element = document.createElement("eui-input");
element.valueMode = "controlled";
element.value = "";
element.placeholder = "Name";
element.nativeAttrs = { "aria-label": "Name" };
element.addEventListener("valueChange", event => { element.value = event.detail; });
document.body.append(element);
```

#### React (TSX)

```tsx
import { useState } from 'react';
import { EuiInput } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const valueMode: Components.EuiInput["valueMode"] = "controlled";
  const [value, setValue] = useState<Components.EuiInput["value"]>("");
  const placeholder: Components.EuiInput["placeholder"] = "Name";
  const nativeAttrs: Components.EuiInput["nativeAttrs"] = { "aria-label": "Name" };
  const handleEvent = (event: Event) => { setValue((event as CustomEvent<Components.EuiInput["value"]>).detail); };
  return (
    <EuiInput
      valueMode={valueMode}
      value={value}
      placeholder={placeholder}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiInput } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiInput],
  template: `
    <eui-input
      [valueMode]="valueMode"
      [value]="value"
      [placeholder]="placeholder"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-input>
  `,
})
export class ExampleComponent {
  readonly valueMode: Components.EuiInput["valueMode"] = "controlled";
  value: Components.EuiInput["value"] = "";
  readonly placeholder: Components.EuiInput["placeholder"] = "Name";
  readonly nativeAttrs: Components.EuiInput["nativeAttrs"] = { "aria-label": "Name" };
  handleEvent(event: Event) { this.value = (event as CustomEvent<Components.EuiInput["value"]>).detail; }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { shallowRef } from 'vue';
import { EuiInput } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const valueMode: Components.EuiInput["valueMode"] = "controlled";
const value = shallowRef<Components.EuiInput["value"]>("");
const placeholder: Components.EuiInput["placeholder"] = "Name";
const nativeAttrs: Components.EuiInput["nativeAttrs"] = { "aria-label": "Name" };
function handleEvent(event: Event) { value.value = (event as CustomEvent<Components.EuiInput["value"]>).detail; }
</script>

<template>
  <EuiInput
    :valueMode="valueMode"
    :value="value"
    :placeholder="placeholder"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-knob

Display a bounded metric. Knob is display-only, with an explicit range and percentage presentation.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-knob");

const element = document.createElement("eui-knob");
element.value = 75;
element.min = 0;
element.max = 100;
element.isPercent = true;
element.nativeAttrs = { "aria-label": "Completion" };
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiKnob } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const value: Components.EuiKnob["value"] = 75;
  const min: Components.EuiKnob["min"] = 0;
  const max: Components.EuiKnob["max"] = 100;
  const isPercent: Components.EuiKnob["isPercent"] = true;
  const nativeAttrs: Components.EuiKnob["nativeAttrs"] = { "aria-label": "Completion" };
  return (
    <EuiKnob value={value} min={min} max={max} isPercent={isPercent} nativeAttrs={nativeAttrs} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiKnob } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiKnob],
  template: `
    <eui-knob
      [value]="value"
      [min]="min"
      [max]="max"
      [isPercent]="isPercent"
      [nativeAttrs]="nativeAttrs"
    ></eui-knob>
  `,
})
export class ExampleComponent {
  readonly value: Components.EuiKnob["value"] = 75;
  readonly min: Components.EuiKnob["min"] = 0;
  readonly max: Components.EuiKnob["max"] = 100;
  readonly isPercent: Components.EuiKnob["isPercent"] = true;
  readonly nativeAttrs: Components.EuiKnob["nativeAttrs"] = { "aria-label": "Completion" };
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiKnob } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const value: Components.EuiKnob["value"] = 75;
const min: Components.EuiKnob["min"] = 0;
const max: Components.EuiKnob["max"] = 100;
const isPercent: Components.EuiKnob["isPercent"] = true;
const nativeAttrs: Components.EuiKnob["nativeAttrs"] = { "aria-label": "Completion" };
</script>

<template>
  <EuiKnob :value="value" :min="min" :max="max" :isPercent="isPercent" :nativeAttrs="nativeAttrs" />
</template>
```

### eui-paginator

Select a page. Page numbers are one-based; defaultValue seeds uncontrolled ownership.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-paginator");

const element = document.createElement("eui-paginator");
element.totalPages = 12;
element.defaultValue = 1;
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Result pages" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiPaginator } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const totalPages: Components.EuiPaginator["totalPages"] = 12;
  const defaultValue: Components.EuiPaginator["defaultValue"] = 1;
  const valueMode: Components.EuiPaginator["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiPaginator["nativeAttrs"] = { "aria-label": "Result pages" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiPaginator
      totalPages={totalPages}
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiPaginator } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiPaginator],
  template: `
    <eui-paginator
      [totalPages]="totalPages"
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-paginator>
  `,
})
export class ExampleComponent {
  readonly totalPages: Components.EuiPaginator["totalPages"] = 12;
  readonly defaultValue: Components.EuiPaginator["defaultValue"] = 1;
  readonly valueMode: Components.EuiPaginator["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiPaginator["nativeAttrs"] = { "aria-label": "Result pages" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiPaginator } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const totalPages: Components.EuiPaginator["totalPages"] = 12;
const defaultValue: Components.EuiPaginator["defaultValue"] = 1;
const valueMode: Components.EuiPaginator["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiPaginator["nativeAttrs"] = { "aria-label": "Result pages" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiPaginator
    :totalPages="totalPages"
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-progressbar

Display progress. Progressbar uses a ratio between 0 and 1, not a percent integer.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-progressbar");

const element = document.createElement("eui-progressbar");
element.value = 0.65;
element.nativeAttrs = { "aria-label": "Upload progress" };
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiProgressbar } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const value: Components.EuiProgressbar["value"] = 0.65;
  const nativeAttrs: Components.EuiProgressbar["nativeAttrs"] = { "aria-label": "Upload progress" };
  return (
    <EuiProgressbar value={value} nativeAttrs={nativeAttrs} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiProgressbar } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiProgressbar],
  template: `
    <eui-progressbar [value]="value" [nativeAttrs]="nativeAttrs"></eui-progressbar>
  `,
})
export class ExampleComponent {
  readonly value: Components.EuiProgressbar["value"] = 0.65;
  readonly nativeAttrs: Components.EuiProgressbar["nativeAttrs"] = { "aria-label": "Upload progress" };
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiProgressbar } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const value: Components.EuiProgressbar["value"] = 0.65;
const nativeAttrs: Components.EuiProgressbar["nativeAttrs"] = { "aria-label": "Upload progress" };
</script>

<template>
  <EuiProgressbar :value="value" :nativeAttrs="nativeAttrs" />
</template>
```

### eui-radio

Standalone radio. Use Radio Group for managed mutually exclusive choices. This standalone option exposes selected.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-radio");

const element = document.createElement("eui-radio");
element.value = "email";
element.nativeAttrs = { name: "notification" };
element.textContent = "Email";
element.addEventListener("selected", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiRadio } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const value: Components.EuiRadio["value"] = "email";
  const nativeAttrs: Components.EuiRadio["nativeAttrs"] = { name: "notification" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiRadio value={value} nativeAttrs={nativeAttrs} onSelected={handleEvent}>Email</EuiRadio>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiRadio } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiRadio],
  template: `
    <eui-radio [value]="value" [nativeAttrs]="nativeAttrs" (selected)="handleEvent($event)">Email</eui-radio>
  `,
})
export class ExampleComponent {
  readonly value: Components.EuiRadio["value"] = "email";
  readonly nativeAttrs: Components.EuiRadio["nativeAttrs"] = { name: "notification" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiRadio } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const value: Components.EuiRadio["value"] = "email";
const nativeAttrs: Components.EuiRadio["nativeAttrs"] = { name: "notification" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiRadio :value="value" :nativeAttrs="nativeAttrs" @selected="handleEvent">Email</EuiRadio>
</template>
```

### eui-radio-group

Select a grouped option. Use direct radio children with distinct values; the group owns the accepted selection.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-radio-group");
await customElements.whenDefined("eui-radio");

const element = document.createElement("eui-radio-group");
element.defaultValue = "email";
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Contact method" };
const child1 = document.createElement("eui-radio");
child1.value = "email";
child1.textContent = "Email";
const child2 = document.createElement("eui-radio");
child2.value = "sms";
child2.textContent = "SMS";
element.append(child1, child2);
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiRadioGroup, EuiRadio } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultValue: Components.EuiRadioGroup["defaultValue"] = "email";
  const valueMode: Components.EuiRadioGroup["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiRadioGroup["nativeAttrs"] = { "aria-label": "Contact method" };
  const value1: Components.EuiRadio["value"] = "email";
  const value2: Components.EuiRadio["value"] = "sms";
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiRadioGroup
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
    >
      <EuiRadio value={value1}>Email</EuiRadio>
      <EuiRadio value={value2}>SMS</EuiRadio>
    </EuiRadioGroup>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiRadioGroup, EuiRadio } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiRadioGroup, EuiRadio],
  template: `
    <eui-radio-group
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    >
      <eui-radio [value]="value1">Email</eui-radio>
      <eui-radio [value]="value2">SMS</eui-radio>
    </eui-radio-group>
  `,
})
export class ExampleComponent {
  readonly defaultValue: Components.EuiRadioGroup["defaultValue"] = "email";
  readonly valueMode: Components.EuiRadioGroup["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiRadioGroup["nativeAttrs"] = { "aria-label": "Contact method" };
  readonly value1: Components.EuiRadio["value"] = "email";
  readonly value2: Components.EuiRadio["value"] = "sms";
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiRadioGroup, EuiRadio } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultValue: Components.EuiRadioGroup["defaultValue"] = "email";
const valueMode: Components.EuiRadioGroup["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiRadioGroup["nativeAttrs"] = { "aria-label": "Contact method" };
const value1: Components.EuiRadio["value"] = "email";
const value2: Components.EuiRadio["value"] = "sms";
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiRadioGroup
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
  >
    <EuiRadio :value="value1">Email</EuiRadio>
    <EuiRadio :value="value2">SMS</EuiRadio>
  </EuiRadioGroup>
</template>
```

### eui-side-nav

Compose navigation. Use direct slot wrappers and the documented .item and .text structure. The app owns navigation.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-side-nav");
await customElements.whenDefined("eui-icon");

const element = document.createElement("eui-side-nav");
element.size = "full";
const child1 = document.createElement("div");
child1.setAttribute("slot", "top");
const child2 = document.createElement("a");
child2.setAttribute("class", "item");
child2.setAttribute("href", "#overview");
const child3 = document.createElement("eui-icon");
child3.name = "home";
child3.setAttribute("aria-hidden", "true");
const child4 = document.createElement("span");
child4.setAttribute("class", "text");
child4.textContent = "Overview";
child2.append(child3, child4);
child1.append(child2);
element.append(child1);
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiSideNav, EuiIcon } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const size: Components.EuiSideNav["size"] = "full";
  const name3: Components.EuiIcon["name"] = "home";
  return (
    <EuiSideNav size={size}>
      <div slot="top">
        <a className="item" href="#overview">
          <EuiIcon name={name3} aria-hidden="true" />
          <span className="text">Overview</span>
        </a>
      </div>
    </EuiSideNav>
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiSideNav, EuiIcon } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiSideNav, EuiIcon],
  template: `
    <eui-side-nav [size]="size">
      <div slot="top">
        <a class="item" href="#overview">
          <eui-icon [name]="name3" aria-hidden="true"></eui-icon>
          <span class="text">Overview</span>
        </a>
      </div>
    </eui-side-nav>
  `,
})
export class ExampleComponent {
  readonly size: Components.EuiSideNav["size"] = "full";
  readonly name3: Components.EuiIcon["name"] = "home";
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiSideNav, EuiIcon } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const size: Components.EuiSideNav["size"] = "full";
const name3: Components.EuiIcon["name"] = "home";
</script>

<template>
  <EuiSideNav :size="size">
    <div slot="top">
      <a class="item" href="#overview">
        <EuiIcon :name="name3" aria-hidden="true" />
        <span class="text">Overview</span>
      </a>
    </div>
  </EuiSideNav>
</template>
```

### eui-slider

Set a normalized ratio. Slider uses a value between 0 and 1; defaultValue initializes uncontrolled ownership.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-slider");

const element = document.createElement("eui-slider");
element.defaultValue = 0.4;
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Volume" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiSlider } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultValue: Components.EuiSlider["defaultValue"] = 0.4;
  const valueMode: Components.EuiSlider["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiSlider["nativeAttrs"] = { "aria-label": "Volume" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiSlider
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiSlider } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiSlider],
  template: `
    <eui-slider
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-slider>
  `,
})
export class ExampleComponent {
  readonly defaultValue: Components.EuiSlider["defaultValue"] = 0.4;
  readonly valueMode: Components.EuiSlider["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiSlider["nativeAttrs"] = { "aria-label": "Volume" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiSlider } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultValue: Components.EuiSlider["defaultValue"] = 0.4;
const valueMode: Components.EuiSlider["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiSlider["nativeAttrs"] = { "aria-label": "Volume" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiSlider
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-snackbar

Dismiss a notification. Visibility belongs to the application. A dismissing request must set open to false; zero awakeTime disables automatic dismissal.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-snackbar");

const element = document.createElement("eui-snackbar");
element.open = true;
element.dismiss = true;
element.awakeTime = 0;
element.variant = "success";
element.header = "Saved";
element.message = "Project updated.";
element.addEventListener("dismissing", () => { element.open = false; });
document.body.append(element);
```

#### React (TSX)

```tsx
import { useState } from 'react';
import { EuiSnackbar } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const [open, setOpen] = useState<Components.EuiSnackbar["open"]>(true);
  const dismiss: Components.EuiSnackbar["dismiss"] = true;
  const awakeTime: Components.EuiSnackbar["awakeTime"] = 0;
  const variant: Components.EuiSnackbar["variant"] = "success";
  const header: Components.EuiSnackbar["header"] = "Saved";
  const message: Components.EuiSnackbar["message"] = "Project updated.";
  const handleEvent = () => { setOpen(false); };
  return (
    <EuiSnackbar
      open={open}
      dismiss={dismiss}
      awakeTime={awakeTime}
      variant={variant}
      header={header}
      message={message}
      onDismissing={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiSnackbar } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiSnackbar],
  template: `
    <eui-snackbar
      [open]="open"
      [dismiss]="dismiss"
      [awakeTime]="awakeTime"
      [variant]="variant"
      [header]="header"
      [message]="message"
      (dismissing)="handleEvent($event)"
    ></eui-snackbar>
  `,
})
export class ExampleComponent {
  open: Components.EuiSnackbar["open"] = true;
  readonly dismiss: Components.EuiSnackbar["dismiss"] = true;
  readonly awakeTime: Components.EuiSnackbar["awakeTime"] = 0;
  readonly variant: Components.EuiSnackbar["variant"] = "success";
  readonly header: Components.EuiSnackbar["header"] = "Saved";
  readonly message: Components.EuiSnackbar["message"] = "Project updated.";
  handleEvent(_event: Event) { this.open = false; }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { shallowRef } from 'vue';
import { EuiSnackbar } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const open = shallowRef<Components.EuiSnackbar["open"]>(true);
const dismiss: Components.EuiSnackbar["dismiss"] = true;
const awakeTime: Components.EuiSnackbar["awakeTime"] = 0;
const variant: Components.EuiSnackbar["variant"] = "success";
const header: Components.EuiSnackbar["header"] = "Saved";
const message: Components.EuiSnackbar["message"] = "Project updated.";
function handleEvent() { open.value = false; }
</script>

<template>
  <EuiSnackbar
    :open="open"
    :dismiss="dismiss"
    :awakeTime="awakeTime"
    :variant="variant"
    :header="header"
    :message="message"
    @dismissing="handleEvent"
   />
</template>
```

### eui-stat

Display named statistics. Object keys are the visible labels.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-stat");

const element = document.createElement("eui-stat");
element.data = { Projects: "12", Completed: "8" };
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiStat } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiStat["data"] = { Projects: "12", Completed: "8" };
  return (
    <EuiStat data={data} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiStat } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiStat],
  template: `
    <eui-stat [data]="data"></eui-stat>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiStat["data"] = { Projects: "12", Completed: "8" };
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiStat } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiStat["data"] = { Projects: "12", Completed: "8" };
</script>

<template>
  <EuiStat :data="data" />
</template>
```

### eui-stepper

Choose a workflow step. The selected step is a zero-based index; the consumer owns the step content.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-stepper");

const element = document.createElement("eui-stepper");
element.steps = ["Details", "Review", "Finish"];
element.defaultValue = 0;
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Workflow" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiStepper } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const steps: Components.EuiStepper["steps"] = ["Details", "Review", "Finish"];
  const defaultValue: Components.EuiStepper["defaultValue"] = 0;
  const valueMode: Components.EuiStepper["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiStepper["nativeAttrs"] = { "aria-label": "Workflow" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiStepper
      steps={steps}
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiStepper } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiStepper],
  template: `
    <eui-stepper
      [steps]="steps"
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-stepper>
  `,
})
export class ExampleComponent {
  readonly steps: Components.EuiStepper["steps"] = ["Details", "Review", "Finish"];
  readonly defaultValue: Components.EuiStepper["defaultValue"] = 0;
  readonly valueMode: Components.EuiStepper["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiStepper["nativeAttrs"] = { "aria-label": "Workflow" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiStepper } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const steps: Components.EuiStepper["steps"] = ["Details", "Review", "Finish"];
const defaultValue: Components.EuiStepper["defaultValue"] = 0;
const valueMode: Components.EuiStepper["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiStepper["nativeAttrs"] = { "aria-label": "Workflow" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiStepper
    :steps="steps"
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-tab

Select a tab. Use canonical lowercase title and icon fields. The application owns the associated content.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-tab");

const element = document.createElement("eui-tab");
element.data = [{ title: "Overview" }, { title: "Activity" }];
element.defaultValue = 0;
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Project sections" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiTab } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiTab["data"] = [{ title: "Overview" }, { title: "Activity" }];
  const defaultValue: Components.EuiTab["defaultValue"] = 0;
  const valueMode: Components.EuiTab["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiTab["nativeAttrs"] = { "aria-label": "Project sections" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiTab
      data={data}
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiTab } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiTab],
  template: `
    <eui-tab
      [data]="data"
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-tab>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiTab["data"] = [{ title: "Overview" }, { title: "Activity" }];
  readonly defaultValue: Components.EuiTab["defaultValue"] = 0;
  readonly valueMode: Components.EuiTab["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiTab["nativeAttrs"] = { "aria-label": "Project sections" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiTab } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiTab["data"] = [{ title: "Overview" }, { title: "Activity" }];
const defaultValue: Components.EuiTab["defaultValue"] = 0;
const valueMode: Components.EuiTab["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiTab["nativeAttrs"] = { "aria-label": "Project sections" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiTab
    :data="data"
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-textarea

Enter multiline text. Use defaultValue for uncontrolled initial text, and nativeAttrs for its accessible name.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-textarea");

const element = document.createElement("eui-textarea");
element.defaultValue = "";
element.valueMode = "uncontrolled";
element.placeholder = "Notes";
element.nativeAttrs = { "aria-label": "Notes" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiTextarea } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const defaultValue: Components.EuiTextarea["defaultValue"] = "";
  const valueMode: Components.EuiTextarea["valueMode"] = "uncontrolled";
  const placeholder: Components.EuiTextarea["placeholder"] = "Notes";
  const nativeAttrs: Components.EuiTextarea["nativeAttrs"] = { "aria-label": "Notes" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiTextarea
      defaultValue={defaultValue}
      valueMode={valueMode}
      placeholder={placeholder}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiTextarea } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiTextarea],
  template: `
    <eui-textarea
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [placeholder]="placeholder"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-textarea>
  `,
})
export class ExampleComponent {
  readonly defaultValue: Components.EuiTextarea["defaultValue"] = "";
  readonly valueMode: Components.EuiTextarea["valueMode"] = "uncontrolled";
  readonly placeholder: Components.EuiTextarea["placeholder"] = "Notes";
  readonly nativeAttrs: Components.EuiTextarea["nativeAttrs"] = { "aria-label": "Notes" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiTextarea } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const defaultValue: Components.EuiTextarea["defaultValue"] = "";
const valueMode: Components.EuiTextarea["valueMode"] = "uncontrolled";
const placeholder: Components.EuiTextarea["placeholder"] = "Notes";
const nativeAttrs: Components.EuiTextarea["nativeAttrs"] = { "aria-label": "Notes" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiTextarea
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :placeholder="placeholder"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-toggle

Choose a filter. Toggle accepts a zero-based index; pass the option records via a property.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-toggle");

const element = document.createElement("eui-toggle");
element.data = [{ text: "All" }, { text: "Unread" }];
element.defaultValue = 0;
element.valueMode = "uncontrolled";
element.nativeAttrs = { "aria-label": "Message filter" };
element.addEventListener("valueChange", event => console.log(event.detail));
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiToggle } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiToggle["data"] = [{ text: "All" }, { text: "Unread" }];
  const defaultValue: Components.EuiToggle["defaultValue"] = 0;
  const valueMode: Components.EuiToggle["valueMode"] = "uncontrolled";
  const nativeAttrs: Components.EuiToggle["nativeAttrs"] = { "aria-label": "Message filter" };
  const handleEvent = (event: Event) => { console.log((event as CustomEvent<unknown>).detail); };
  return (
    <EuiToggle
      data={data}
      defaultValue={defaultValue}
      valueMode={valueMode}
      nativeAttrs={nativeAttrs}
      onValueChange={handleEvent}
     />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiToggle } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiToggle],
  template: `
    <eui-toggle
      [data]="data"
      [defaultValue]="defaultValue"
      [valueMode]="valueMode"
      [nativeAttrs]="nativeAttrs"
      (valueChange)="handleEvent($event)"
    ></eui-toggle>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiToggle["data"] = [{ text: "All" }, { text: "Unread" }];
  readonly defaultValue: Components.EuiToggle["defaultValue"] = 0;
  readonly valueMode: Components.EuiToggle["valueMode"] = "uncontrolled";
  readonly nativeAttrs: Components.EuiToggle["nativeAttrs"] = { "aria-label": "Message filter" };
  handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiToggle } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiToggle["data"] = [{ text: "All" }, { text: "Unread" }];
const defaultValue: Components.EuiToggle["defaultValue"] = 0;
const valueMode: Components.EuiToggle["valueMode"] = "uncontrolled";
const nativeAttrs: Components.EuiToggle["nativeAttrs"] = { "aria-label": "Message filter" };
function handleEvent(event: Event) { console.log((event as CustomEvent<unknown>).detail); }
</script>

<template>
  <EuiToggle
    :data="data"
    :defaultValue="defaultValue"
    :valueMode="valueMode"
    :nativeAttrs="nativeAttrs"
    @valueChange="handleEvent"
   />
</template>
```

### eui-tree

Display a nested hierarchy. Tree currently uses capitalized Title, Children and Action fields.

#### Native Web Components (TypeScript)

```ts
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import type {} from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

await defineCustomElements(window);
await customElements.whenDefined("eui-tree");

const element = document.createElement("eui-tree");
element.data = [{ id: "projects", Title: "Projects", Children: [{ id: "current", Title: "Current", Action: () => console.log("Current") }] }];
element.collapse = true;
element.nativeAttrs = { "aria-label": "Project tree" };
document.body.append(element);
```

#### React (TSX)

```tsx
import { EuiTree } from '@ilecy/ensemble-ui/react';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

export function Example() {
  const data: Components.EuiTree["data"] = [{ id: "projects", Title: "Projects", Children: [{ id: "current", Title: "Current", Action: () => console.log("Current") }] }];
  const collapse: Components.EuiTree["collapse"] = true;
  const nativeAttrs: Components.EuiTree["nativeAttrs"] = { "aria-label": "Project tree" };
  return (
    <EuiTree data={data} collapse={collapse} nativeAttrs={nativeAttrs} />
  );
}
```

#### Angular (standalone)

```ts
import { Component } from '@angular/core';
import { EuiTree } from '@ilecy/ensemble-ui/angular';
import type { Components } from '@ilecy/ensemble-ui/components';

@Component({
  standalone: true,
  selector: "app-example",
  imports: [EuiTree],
  template: `
    <eui-tree [data]="data" [collapse]="collapse" [nativeAttrs]="nativeAttrs"></eui-tree>
  `,
})
export class ExampleComponent {
  readonly data: Components.EuiTree["data"] = [{ id: "projects", Title: "Projects", Children: [{ id: "current", Title: "Current", Action: () => console.log("Current") }] }];
  readonly collapse: Components.EuiTree["collapse"] = true;
  readonly nativeAttrs: Components.EuiTree["nativeAttrs"] = { "aria-label": "Project tree" };
}
```

#### Vue (SFC)

```vue
<script setup lang="ts">
import { EuiTree } from '@ilecy/ensemble-ui/vue';
import type { Components } from '@ilecy/ensemble-ui/components';
import '@ilecy/ensemble-ui/styles.css';

const data: Components.EuiTree["data"] = [{ id: "projects", Title: "Projects", Children: [{ id: "current", Title: "Current", Action: () => console.log("Current") }] }];
const collapse: Components.EuiTree["collapse"] = true;
const nativeAttrs: Components.EuiTree["nativeAttrs"] = { "aria-label": "Project tree" };
</script>

<template>
  <EuiTree :data="data" :collapse="collapse" :nativeAttrs="nativeAttrs" />
</template>
```
