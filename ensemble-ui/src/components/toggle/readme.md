# eui-toggle



<!-- Auto Generated Below -->


## Overview

Selects an option from a supplied set using its index value.

## Properties

| Property       | Attribute       | Description                                                                                                                              | Type                                          | Default     |
| -------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `data`         | --              | Ordered toggle options with text and optional icon and disabled flag.                                                                    | `ToggleItem[]`                                | `[]`        |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                 | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      | Prevents user activation and value changes; external property writes remain available.                                                   | `boolean`                                     | `false`     |
| `form`         | `form`          | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`                         | `undefined` |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`                         | `undefined` |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                 | `boolean`                                     | `false`     |
| `required`     | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                                     | `false`     |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                         | `undefined` |
| `value`        | `value`         | Accepted zero-based index into the supplied options; explicit controlled valueMode makes changes requests.                               | `number`                                      | `0`         |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                       | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event          | Description                                                                                                                                                                 | Type                  |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `valueChange`  | Canonical notification carrying the proposed zero-based enabled item index when it differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<number>` |
| `valueChanged` | Legacy enabled item activation carrying a zero-based index; precedes valueChange when the selected index differs.                                                           | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-toggle --> eui-icon
  style eui-toggle fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
