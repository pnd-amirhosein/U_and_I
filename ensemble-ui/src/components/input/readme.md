# eui-input



<!-- Auto Generated Below -->


## Properties

| Property            | Attribute            | Description                                                          | Type                                                                                                                                                                                                                 | Default                                            |
| ------------------- | -------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `alert`             | --                   |                                                                      | `{ message: string; type: "danger" \| "success"; }`                                                                                                                                                                  | `{ message: "There's an error!", type: "danger" }` |
| `compact`           | `compact`            |                                                                      | `boolean \| undefined`                                                                                                                                                                                               | `false`                                            |
| `defaultValue`      | `default-value`      | Initial value for self-managed controls.                             | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `disabled`          | `disabled`           | Prevent user interaction.                                            | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `errorMessage`      | `error-message`      | Optional error text override, including an intentional empty string. | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `invalid`           | `invalid`            | External invalid state; false never overrides a failed local rule.   | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `loading`           | `loading`            | Pending work; does not lock editable text/search controls.           | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `max`               | `max`                |                                                                      | `number \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `min`               | `min`                |                                                                      | `number \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `mode`              | `mode`               |                                                                      | `"normal" \| "outline" \| "text-input"`                                                                                                                                                                              | `'normal'`                                         |
| `nativeAttrs`       | --                   |                                                                      | `any \| string \| undefined`                                                                                                                                                                                         | `undefined`                                        |
| `noClearButton`     | `noclearbutton`      |                                                                      | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `placeholder`       | `placeholder`        |                                                                      | `string`                                                                                                                                                                                                             | `''`                                               |
| `readonly`          | `readonly`           | Allow reading without user modification.                             | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `showClear`         | `showclear`          |                                                                      | `boolean \| undefined`                                                                                                                                                                                               | `true`                                             |
| `step`              | `step`               |                                                                      | `number`                                                                                                                                                                                                             | `1`                                                |
| `styleValue`        | `stylevalue`         |                                                                      | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `type`              | `type`               |                                                                      | `string`                                                                                                                                                                                                             | `'text'`                                           |
| `validation`        | --                   |                                                                      | `undefined \| ({ required?: boolean \| undefined; minLength?: number \| undefined; maxLength?: number \| undefined; pattern?: RegExp \| undefined; custom?: ((value: string) => string \| boolean) \| undefined; })` | `undefined`                                        |
| `validationDisplay` | `validation-display` | Show local feedback immediately or after the first enabled blur.     | `"blur" \| "immediate"`                                                                                                                                                                                              | `'immediate'`                                      |
| `value`             | `value`              | External value prop (mutable so it can be updated from parent)       | `string`                                                                                                                                                                                                             | `''`                                               |
| `valueMode`         | `value-mode`         | Explicit value ownership; fixed at initialization.                   | `"controlled" \| "uncontrolled" \| undefined`                                                                                                                                                                        | `undefined`                                        |


## Events

| Event         | Description                                 | Type                  |
| ------------- | ------------------------------------------- | --------------------- |
| `change`      |                                             | `CustomEvent<any>`    |
| `clear`       |                                             | `CustomEvent<any>`    |
| `keyDown`     |                                             | `CustomEvent<any>`    |
| `keyPress`    |                                             | `CustomEvent<any>`    |
| `keyUp`       |                                             | `CustomEvent<any>`    |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<string>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty text value, respecting interaction locks and ownership.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the native text control when enabled. Readonly controls may be focused.

#### Returns

Type: `Promise<void>`



### `validate() => Promise<ValidationResult>`

Evaluate the accepted value and reveal feedback without emitting a blur or value event.

#### Returns

Type: `Promise<ValidationResult>`




## Slots

| Slot         | Description |
| ------------ | ----------- |
| `"icon-end"` |             |


## Dependencies

### Used by

 - [eui-auto-complete](../autocomplete)
 - [eui-chips](../chips)
 - [eui-datepicker](../datepicker)
 - [eui-dropdown](../dropdown)

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-input --> eui-icon
  eui-auto-complete --> eui-input
  eui-chips --> eui-input
  eui-datepicker --> eui-input
  eui-dropdown --> eui-input
  style eui-input fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
