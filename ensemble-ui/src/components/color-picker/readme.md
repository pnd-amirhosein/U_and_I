# eui-color-picker



<!-- Auto Generated Below -->


## Overview

Selects a color through a configurable picker interface.

## Properties

| Property       | Attribute       | Description                                                                                                                                                  | Type                                | Default     |
| -------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | ----------- |
| `defaultValue` | `default-value` | Initial confirmed hex color in uncontrolled mode; invalid values leave the existing color unchanged.                                                         | `string \| undefined`               | `undefined` |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                                                                                    | `boolean`                           | `false`     |
| `form`         | `form`          | ID of the associated native form, allowing association outside the form element.                                                                             | `string \| undefined`               | `undefined` |
| `mode`         | `mode`          | Picker presentation: compact, standard or full.                                                                                                              | `"compact" \| "full" \| "standard"` | `"compact"` |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                                                                                              | `string \| undefined`               | `undefined` |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence.                     | `any \| string \| undefined`        | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                                     | `boolean`                           | `false`     |
| `required`     | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                                     | `boolean`                           | `false`     |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                                                   | `string \| undefined`               | `undefined` |
| `value`        | `value`         | Accepted confirmed hex color. Valid three- or six-digit hex is normalized to uppercase six-digit form; a defined initial value enables controlled ownership. | `string \| undefined`               | `undefined` |


## Events

| Event         | Description                                                                                                                                                                                                           | Type                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `changed`     | Legacy confirmation notification carrying the confirmed hex string, even when unchanged; precedes valueChange when the color differs.                                                                                 | `CustomEvent<string>` |
| `valueChange` | Canonical notification carrying a proposed valid confirmed hex string when it differs; not emitted for editor drafts or cancellation. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<string>` |


## Methods

### `close() => Promise<void>`

Close the editor and discard its unconfirmed draft.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the editor using the last confirmed color.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-color-picker --> eui-icon
  style eui-color-picker fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
