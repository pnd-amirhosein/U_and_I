# eui-textarea



<!-- Auto Generated Below -->


## Overview

Edits multiline text with validation and interaction-state options.

## Properties

| Property            | Attribute            | Description                                                                                                                              | Type                                                                                                                                                                                                                 | Default                                            |
| ------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `alert`             | --                   | Fallback validation feedback configuration with a message and danger or success type.                                                    | `{ message: string; type: "danger" \| "success"; }`                                                                                                                                                                  | `{ message: "There's an error!", type: "danger" }` |
| `defaultValue`      | `default-value`      | Initial value for self-managed controls.                                                                                                 | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `disabled`          | `disabled`           | Prevent user interaction.                                                                                                                | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `errorMessage`      | `error-message`      | Optional error text override, including an intentional empty string.                                                                     | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `invalid`           | `invalid`            | External invalid state; false never overrides a failed local rule.                                                                       | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `loading`           | `loading`            | Pending work; does not lock editable text/search controls.                                                                               | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `max`               | `max`                | Upper numeric bound used by number-mode step actions.                                                                                    | `number \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `min`               | `min`                | Lower numeric bound used by number-mode step actions.                                                                                    | `number \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `mode`              | `mode`               | Textarea surface treatment: normal, outline or text-textarea.                                                                            | `"normal" \| "outline" \| "text-textarea"`                                                                                                                                                                           | `'normal'`                                         |
| `nativeAttrs`       | --                   | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                                                                                                                                                                         | `undefined`                                        |
| `noClearButton`     | `noclearbutton`      | Hides the editor’s clear action without changing its accepted value.                                                                     | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `placeholder`       | `placeholder`        | Hint displayed when the text editor is empty; not a replacement for an accessible label.                                                 | `string`                                                                                                                                                                                                             | `''`                                               |
| `readonly`          | `readonly`           | Allow reading without user modification.                                                                                                 | `boolean`                                                                                                                                                                                                            | `false`                                            |
| `showClear`         | `showclear`          | Allows the clear action for nonempty editable content unless noClearButton suppresses it.                                                | `boolean \| undefined`                                                                                                                                                                                               | `true`                                             |
| `step`              | `step`               | Numeric increment used by number-mode step actions.                                                                                      | `number`                                                                                                                                                                                                             | `1`                                                |
| `styleValue`        | `stylevalue`         | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                                                                                                                                                                                | `undefined`                                        |
| `type`              | `type`               | Editor mode; number and password enable component-specific controls while the editor remains a textarea.                                 | `string`                                                                                                                                                                                                             | `'text'`                                           |
| `validation`        | --                   | Synchronous text validation rules, including required, length, pattern and custom callback checks.                                       | `undefined \| ({ required?: boolean \| undefined; minLength?: number \| undefined; maxLength?: number \| undefined; pattern?: RegExp \| undefined; custom?: ((value: string) => string \| boolean) \| undefined; })` | `undefined`                                        |
| `validationDisplay` | `validation-display` | Show local feedback immediately or after the first enabled blur.                                                                         | `"blur" \| "immediate"`                                                                                                                                                                                              | `'immediate'`                                      |
| `value`             | `value`              | External value prop (mutable so it can be updated from parent)                                                                           | `string`                                                                                                                                                                                                             | `''`                                               |
| `valueMode`         | `value-mode`         | Explicit value ownership; fixed at initialization.                                                                                       | `"controlled" \| "uncontrolled" \| undefined`                                                                                                                                                                        | `undefined`                                        |


## Events

| Event         | Description                                                                                                                                                                                                                               | Type                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `change`      | Legacy mixed-payload notification: native change Event or { value: string } for numeric step actions. Use valueChange for model synchronization.                                                                                          | `CustomEvent<any>`    |
| `clear`       | Legacy clear-action notification with null detail; precedes valueChange if the accepted text differs from empty.                                                                                                                          | `CustomEvent<any>`    |
| `keyDown`     | Forwarded native keydown KeyboardEvent in detail; not a value-change notification.                                                                                                                                                        | `CustomEvent<any>`    |
| `keyPress`    | Forwarded native keypress KeyboardEvent in detail; browser-dependent legacy keyboard event.                                                                                                                                               | `CustomEvent<any>`    |
| `keyUp`       | Forwarded native keyup KeyboardEvent in detail; not a value-change notification.                                                                                                                                                          | `CustomEvent<any>`    |
| `valueChange` | Canonical text notification carrying the proposed string; emitted on committed edits, clear or step when the value differs. IME drafts are not committed. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<string>` |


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

| Slot         | Description                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"icon-end"` | Trailing adornment in the editor icon area; consumer-supplied actions require their own accessible name, keyboard behavior and disabled-state handling. |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-textarea --> eui-icon
  style eui-textarea fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
