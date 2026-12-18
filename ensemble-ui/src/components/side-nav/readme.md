# eui-side-nav



<!-- Auto Generated Below -->


## Overview

Organizes navigation content into top, middle and bottom regions.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                         | Default     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `direction`   | `direction`  | Left-to-right or right-to-left navigation direction.                                                                                     | `"ltr" \| "rtl"`             | `"ltr"`     |
| `mode`        | `mode`       | Start alignment or the default middle layout for navigation regions.                                                                     | `"middle" \| "start"`        | `"middle"`  |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined` |
| `size`        | `size`       | Full-height navigation or compact floating navigation layout.                                                                            | `"compact" \| "full"`        | `"full"`    |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined` |


## Slots

| Slot       | Description                                                                             |
| ---------- | --------------------------------------------------------------------------------------- |
| `"bottom"` | Bottom navigation region; use the documented item and text classes for the rail layout. |
| `"middle"` | Middle navigation region; use the documented item and text classes for the rail layout. |
| `"top"`    | Top navigation region; use the documented item and text classes for the rail layout.    |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
