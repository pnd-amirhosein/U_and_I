# eui-radio-group



<!-- Auto Generated Below -->


## Overview

Coordinates selection among radio options and exposes the selected form value.

## Properties

| Property       | Attribute       | Description                                                                                                                                         | Type                                          | Default        |
| -------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------- |
| `alignment`    | `alignment`     | <span style="color:red">**[DEPRECATED]**</span> Use orientation.<br/><br/>Legacy layout axis; orientation takes precedence when supplied.           | `"horizontal" \| "vertical"`                  | `"horizontal"` |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                            | `null \| string \| undefined`                 | `undefined`    |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                                                                           | `boolean`                                     | `false`        |
| `form`         | `form`          | ID of the associated native form, allowing association outside the form element.                                                                    | `string \| undefined`                         | `undefined`    |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                                                                                     | `string \| undefined`                         | `undefined`    |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence.            | `any \| string \| undefined`                  | `undefined`    |
| `orientation`  | `orientation`   | Axis of the radio group; overrides alignment when supplied.                                                                                         | `"horizontal" \| "vertical" \| undefined`     | `undefined`    |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                            | `boolean`                                     | `false`        |
| `required`     | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                            | `boolean`                                     | `false`        |
| `selected`     | `selected`      | <span style="color:red">**[DEPRECATED]**</span> Use value.<br/><br/>Legacy selected radio value; the canonical value takes precedence when defined. | `string \| undefined`                         | `undefined`    |
| `stacked`      | `stacked`       | Uses the stacked visual treatment instead of separate radio items.                                                                                  | `boolean`                                     | `false`        |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                                          | `string \| undefined`                         | `undefined`    |
| `value`        | `value`         | Selected radio value; null means no selection. Uses legacy mutable behavior in v0.0.18.                                                             | `null \| string \| undefined`                 | `undefined`    |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                                  | `"controlled" \| "uncontrolled" \| undefined` | `undefined`    |


## Events

| Event         | Description                                                                                                                                                                                               | Type                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `changed`     | Legacy accepted radio activation carrying the string value; precedes valueChange when the selection differs.                                                                                              | `CustomEvent<string>`         |
| `valueChange` | Canonical notification carrying the proposed selected radio value when it differs; the declared domain also permits null. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<null \| string>` |


## Slots

| Slot | Description                                                                                    |
| ---- | ---------------------------------------------------------------------------------------------- |
|      | Radio options using eui-radio children with distinct values; the nearest group owns selection. |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
