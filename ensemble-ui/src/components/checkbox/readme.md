# eui-checkbox



<!-- Auto Generated Below -->


## Overview

Cycles through configurable checkbox states for selection and form input.

## Properties

| Property       | Attribute       | Description                                                                                                                              | Type                                                    | Default                                |
| -------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------- |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                 | `"false" \| "null" \| "partial" \| "true" \| undefined` | `undefined`                            |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                                                                | `boolean`                                               | `false`                                |
| `form`         | `form`          | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`                                   | `undefined`                            |
| `mode`         | `mode`          | Filled or outlined checkbox appearance.                                                                                                  | `"fill" \| "outline"`                                   | `"fill"`                               |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`                                   | `undefined`                            |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                            | `undefined`                            |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                 | `boolean`                                               | `false`                                |
| `required`     | `required`      | Requires the accepted checkbox state to be the string true for native form validity.                                                     | `boolean`                                               | `false`                                |
| `size`         | `size`          | Visual size on the shared sm, md and lg scale.                                                                                           | `"lg" \| "md" \| "sm"`                                  | `"md"`                                 |
| `states`       | --              | Ordered cycle of supported checkbox states; invalid or duplicate entries are normalized.                                                 | `CheckboxValue[]`                                       | `['null', 'false', 'partial', 'true']` |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                   | `undefined`                            |
| `value`        | `value`         | Accepted checkbox state, one of the strings null, false, partial or true; not a JavaScript boolean or null.                              | `"false" \| "null" \| "partial" \| "true"`              | `'null'`                               |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                       | `"controlled" \| "uncontrolled" \| undefined`           | `undefined`                            |


## Events

| Event         | Description                                                                                                                                                                                                       | Type                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `valueChange` | Canonical state-cycle notification carrying one of the four string states, not a boolean or null. Emitted on a permitted cycle before the separate native-style change event; in controlled mode it is a request. | `CustomEvent<"false" \| "null" \| "partial" \| "true">` |


## Slots

| Slot | Description                                                                        |
| ---- | ---------------------------------------------------------------------------------- |
|      | Visible checkbox label inside the native label; avoid nested interactive controls. |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-checkbox --> eui-icon
  style eui-checkbox fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
