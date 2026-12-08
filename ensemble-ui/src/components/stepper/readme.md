# eui-stepper



<!-- Auto Generated Below -->


## Overview

Displays and selects steps in an ordered workflow.

## Properties

| Property       | Attribute       | Description                                                                                                                                                                           | Type                                          | Default        |
| -------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------- |
| `currentStep`  | `current-step`  | <span style="color:red">**[DEPRECATED]**</span> Use value for the zero-based current step.<br/><br/>Legacy zero-based step index; the canonical value takes precedence when supplied. | `number`                                      | `0`            |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                                                              | `number \| undefined`                         | `undefined`    |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                                                                                                             | `boolean`                                     | `false`        |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence.                                              | `any \| string \| undefined`                  | `undefined`    |
| `orientation`  | `orientation`   | Horizontal or vertical layout axis.                                                                                                                                                   | `"horizontal" \| "vertical"`                  | `"horizontal"` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                                                              | `boolean`                                     | `false`        |
| `steps`        | --              | Ordered step labels; the step count can represent the completed state.                                                                                                                | `string[]`                                    | `[]`           |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                                                                            | `string \| undefined`                         | `undefined`    |
| `value`        | `value`         | Zero-based current step; steps.length represents completion.                                                                                                                          | `number \| undefined`                         | `undefined`    |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                                                                    | `"controlled" \| "uncontrolled" \| undefined` | `undefined`    |


## Events

| Event         | Description                                                                                                                                                         | Type                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `stepSelect`  | Legacy valid step activation carrying a zero-based index; precedes valueChange when the selected index differs.                                                     | `CustomEvent<number>` |
| `valueChange` | Canonical notification carrying the proposed zero-based step index when it differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-badge](../badge)

### Graph
```mermaid
graph TD;
  eui-stepper --> eui-icon
  eui-stepper --> eui-badge
  style eui-stepper fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
