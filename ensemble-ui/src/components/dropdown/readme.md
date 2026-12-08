# eui-dropdown



<!-- Auto Generated Below -->


## Overview

Selects an item from a supplied collection using an editor and popup list.

## Properties

| Property           | Attribute       | Description                                                                                                                              | Type                         | Default     |
| ------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `compact`          | `compact`       | Uses the compact visual layout.                                                                                                          | `boolean \| undefined`       | `false`     |
| `data`             | --              | Collection of selectable items used for filtering and selection.                                                                         | `any[]`                      | `[]`        |
| `defaultSelection` | --              | Initial uncontrolled selection.                                                                                                          | `unknown`                    | `undefined` |
| `defaultValue`     | `defaultvalue`  | Legacy initial or updated display text, ignored in managed selection mode; use defaultSelection for an initial domain item.              | `string`                     | `''`        |
| `disabled`         | `disabled`      | Prevent user interaction.                                                                                                                | `boolean`                    | `false`     |
| `displayField`     | `displayfield`  | Property path used to derive the display label from an item object.                                                                      | `string \| undefined`        | `undefined` |
| `form`             | `form`          | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`        | `undefined` |
| `loading`          | `loading`       | Pending work; does not lock editable text/search controls.                                                                               | `boolean`                    | `false`     |
| `name`             | `name`          | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`        | `undefined` |
| `nativeAttrs`      | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined` |
| `noClearButton`    | `noclearbutton` | Hides the editor’s clear action without changing its accepted value.                                                                     | `boolean`                    | `false`     |
| `placeholder`      | `placeholder`   | Hint displayed when the text editor is empty; not a replacement for an accessible label.                                                 | `string`                     | `''`        |
| `readonly`         | `readonly`      | Allow reading without user modification.                                                                                                 | `boolean`                    | `false`     |
| `required`         | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                    | `false`     |
| `styleValue`       | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined` |
| `suggestions`      | --              | Current filtered suggestion collection, maintained by the component during interaction.                                                  | `any[]`                      | `[]`        |
| `value`            | --              | Selected item; null clears. Set as a DOM property.                                                                                       | `unknown`                    | `undefined` |


## Events

| Event          | Description                                                                                                                                                                                           | Type                   |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `itemSelected` | Legacy selection notification carrying the selected item; emitted before valueChange on selection. Prefer valueChange for model synchronization.                                                      | `CustomEvent<any>`     |
| `valueChange`  | Canonical selection notification carrying the proposed selected item or null on clear, when the domain value differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<unknown>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection and close the popup.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close the popup and dispose its resources, even when locked.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the popup if available; repeated calls leave an open popup unchanged.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the internal text control when enabled.

#### Returns

Type: `Promise<void>`




## Dependencies

### Used by

 - [eui-calendar-header](../calendars/eui-calendar-body)

### Depends on

- [eui-icon](../icon)
- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-dropdown --> eui-icon
  eui-dropdown --> eui-input
  eui-input --> eui-icon
  eui-calendar-header --> eui-dropdown
  style eui-dropdown fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
