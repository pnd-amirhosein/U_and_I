# eui-badge



<!-- Auto Generated Below -->


## Overview

Displays compact status, text, count or icon indicators.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                                                                                            | Default     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------- |
| `color`       | `color`      | Badge color and border treatment.                                                                                                        | `"danger" \| "outline" \| "outline-filled" \| "pending" \| "primary" \| "success" \| "warning"` | `'primary'` |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                                                    | `undefined` |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                                                           | `undefined` |
| `type`        | `type`       | Badge content presentation: blank, icon, number, text-icon or text.                                                                      | `"blank" \| "icon" \| "number" \| "text" \| "text-icon"`                                        | `'blank'`   |


## Slots

| Slot | Description                                                               |
| ---- | ------------------------------------------------------------------------- |
|      | Badge text, count or decorative icon; match content to the selected type. |


## Dependencies

### Used by

 - [eui-stepper](../stepper)
 - [eui-tab](../tab)

### Graph
```mermaid
graph TD;
  eui-stepper --> eui-badge
  eui-tab --> eui-badge
  style eui-badge fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
