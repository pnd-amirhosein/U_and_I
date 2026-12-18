# eui-slider



<!-- Auto Generated Below -->


## Overview

Edits a numeric ratio through a slider track and thumb.

## Properties

| Property       | Attribute       | Description                                                                                                                              | Type                                          | Default     |
| -------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                 | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                                                                | `boolean`                                     | `false`     |
| `form`         | `form`          | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`                         | `undefined` |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`                         | `undefined` |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                 | `boolean`                                     | `false`     |
| `required`     | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                                     | `false`     |
| `size`         | `size`          | Visual size on the shared sm, md and lg scale.                                                                                           | `"lg" \| "md" \| "sm"`                        | `"md"`      |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                         | `undefined` |
| `value`        | `value`         | Accepted numeric ratio from 0 to 1; explicit controlled valueMode makes user changes requests.                                           | `number`                                      | `0`         |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                       | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event         | Description                                                                                                                                                                                                       | Type                  |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `change`      | Legacy numeric ratio notification rounded to two decimal places on a permitted value request; precedes valueChange when the rounded ratio differs.                                                                | `CustomEvent<number>` |
| `valueChange` | Canonical notification carrying the proposed ratio rounded to two decimal places when it differs from the accepted rounded value. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<number>` |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
