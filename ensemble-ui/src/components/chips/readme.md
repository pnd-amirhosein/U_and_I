# eui-chips



<!-- Auto Generated Below -->


## Overview

Edits a collection of selected items with optional suggestions.

## Properties

| Property       | Attribute      | Description                                                                                                                              | Type                         | Default     |
| -------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `data`         | --             | Available options used to populate and filter the suggestion menu.                                                                       | `any[]`                      | `[]`        |
| `defaultValue` | --             | Initial selected items in uncontrolled mode; subsequent changes are not a reset.                                                         | `undefined \| unknown[]`     | `undefined` |
| `disabled`     | `disabled`     | Prevent user interaction.                                                                                                                | `boolean`                    | `false`     |
| `displayField` | `displayfield` | Property path used to derive the display label from an item object.                                                                      | `string \| undefined`        | `undefined` |
| `form`         | `form`         | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`        | `undefined` |
| `loading`      | `loading`      | Pending work; does not lock editable text/search controls.                                                                               | `boolean`                    | `false`     |
| `name`         | `name`         | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`        | `undefined` |
| `nativeAttrs`  | --             | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined` |
| `placeholder`  | `placeholder`  | Hint displayed when the text editor is empty; not a replacement for an accessible label.                                                 | `string`                     | `''`        |
| `readonly`     | `readonly`     | Allow reading without user modification.                                                                                                 | `boolean`                    | `false`     |
| `required`     | `required`     | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                    | `false`     |
| `styleValue`   | `stylevalue`   | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined` |
| `suggestions`  | --             | Current suggestion collection, managed and replaced by the component while interacting.                                                  | `any[]`                      | `[]`        |
| `value`        | --             | Accepted selected-item array. Providing it at initialization selects controlled ownership; use a replacement array for updates.          | `undefined \| unknown[]`     | `undefined` |


## Events

| Event          | Description                                                                                                                                                                                                        | Type                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| `itemSelected` | Legacy declaration retained for compatibility; the current Chips implementation does not emit it. Subscribe to valueChange for selection changes.                                                                  | `CustomEvent<any>`       |
| `valueChange`  | Canonical notification carrying a replacement array of selected items on toggle, effective removal or clear; not the search query. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<unknown[]>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection array, not merely an empty search query.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close both owned popups without changing the selection.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the suggestions list (not the selected-items counter menu).

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the search input when enabled.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-chips --> eui-icon
  eui-chips --> eui-input
  eui-input --> eui-icon
  style eui-chips fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
