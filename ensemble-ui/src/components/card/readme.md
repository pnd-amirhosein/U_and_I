# eui-card



<!-- Auto Generated Below -->


## Overview

Groups content in a card with optional image and layout variations.

## Properties

| Property      | Attribute     | Description                                                                                                                              | Type                                                   | Default      |
| ------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------ |
| `img`         | `img`         | Image source used by the card layout.                                                                                                    | `string`                                               | `""`         |
| `mode`        | `mode`        | Card presentation: classic, belt, lollipop, gem or flag.                                                                                 | `"belt" \| "classic" \| "flag" \| "gem" \| "lollipop"` | `'classic'`  |
| `nativeAttrs` | --            | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                           | `undefined`  |
| `orientation` | `orientation` | Horizontal or vertical layout axis.                                                                                                      | `"horizontal" \| "vertical"`                           | `"vertical"` |
| `styleValue`  | `stylevalue`  | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                  | `undefined`  |


## Slots

| Slot | Description                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------- |
|      | Card body following the component-owned image; use a .content wrapper for the provided layout and typography. |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
