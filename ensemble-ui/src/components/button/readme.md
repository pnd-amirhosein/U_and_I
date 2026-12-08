# ensemble-button

examples:

<eui-button size="sm" variant="primary">Small Primary</eui-button>
<eui-button size="lg" variant="danger">Large Danger</eui-button>
<eui-button size="2xl" variant="success" disabled>Disabled Success</eui-button>




<!-- Auto Generated Below -->


## Overview

Triggers actions through a styled button with size, mode, variant, disabled and loading options.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                                                                     | Default     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------- |
| `disabled`    | `disabled`   | Prevent user interaction.                                                                                                                | `boolean`                                                                | `false`     |
| `loading`     | `loading`    | Pending action; blocks repeat activation.                                                                                                | `boolean`                                                                | `false`     |
| `mode`        | `mode`       | Button surface treatment: normal, outline or text-button.                                                                                | `"normal" \| "outline" \| "text-button"`                                 | `"normal"`  |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                             | `undefined` |
| `size`        | `size`       | Visual size on the shared sm, md and lg scale.                                                                                           | `"lg" \| "md" \| "sm"`                                                   | `"md"`      |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                                    | `undefined` |
| `variant`     | `variant`    | Semantic button color treatment.                                                                                                         | `"danger" \| "info" \| "neutral" \| "primary" \| "success" \| "warning"` | `'primary'` |


## Slots

| Slot | Description                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------- |
|      | Button label and decorative icon content inside the native button; do not nest interactive controls. |


## Dependencies

### Used by

 - [eui-empty-state](../empty-state)
 - [eui-snackbar](../snackbar)

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-button --> eui-icon
  eui-empty-state --> eui-button
  eui-snackbar --> eui-button
  style eui-button fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
