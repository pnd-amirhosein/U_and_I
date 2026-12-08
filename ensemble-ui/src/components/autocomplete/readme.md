# eui-auto-complete



<!-- Auto Generated Below -->


## Overview

Suggests matching items as the user types, with application-provided asynchronous suggestions.

## Properties

| Property           | Attribute      | Description                                                                                                                              | Type                                               | Default     |
| ------------------ | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------- |
| `defaultValue`     | --             | Initial uncontrolled selection.                                                                                                          | `unknown`                                          | `undefined` |
| `disabled`         | `disabled`     | Prevent user interaction.                                                                                                                | `boolean`                                          | `false`     |
| `displayField`     | `displayfield` | Property path used to derive the display label from an item object.                                                                      | `string \| undefined`                              | `undefined` |
| `fetchSuggestions` | --             | Asynchronous callback receiving the typed query and returning matching items; obsolete responses are ignored.                            | `((query: string) => Promise<any[]>) \| undefined` | `undefined` |
| `form`             | `form`         | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`                              | `undefined` |
| `loading`          | `loading`      | Pending work; does not lock editable text/search controls.                                                                               | `boolean`                                          | `false`     |
| `name`             | `name`         | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`                              | `undefined` |
| `nativeAttrs`      | --             | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                       | `undefined` |
| `placeholder`      | `placeholder`  | Hint displayed when the text editor is empty; not a replacement for an accessible label.                                                 | `string`                                           | `''`        |
| `readonly`         | `readonly`     | Allow reading without user modification.                                                                                                 | `boolean`                                          | `false`     |
| `required`         | `required`     | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                                          | `false`     |
| `styleValue`       | `stylevalue`   | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                              | `undefined` |
| `value`            | --             | Selected item; null clears. Set as a DOM property.                                                                                       | `unknown`                                          | `undefined` |


## Events

| Event          | Description                                                                                                                                                                                                                            | Type                   |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `itemSelected` | Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization.                                                                                       | `CustomEvent<any>`     |
| `valueChange`  | Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs; query text is not the selection. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<unknown>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection and cancel outstanding suggestion work.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close suggestions and invalidate any pending fetch.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Fetch suggestions for the current query unless already open or fetching.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the internal text control when enabled.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-auto-complete --> eui-input
  eui-input --> eui-icon
  style eui-auto-complete fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
