# eui-empty-state



<!-- Auto Generated Below -->


## Overview

Presents an empty-content message with optional icon and action buttons.

## Properties

| Property          | Attribute         | Description                                                                                                                              | Type                         | Default     |
| ----------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `icon`            | `icon`            | Name of the icon displayed above the empty-state content.                                                                                | `string \| undefined`        | `undefined` |
| `nativeAttrs`     | --                | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined` |
| `primaryAction`   | `primaryaction`   | Label of the optional primary action.                                                                                                    | `string \| undefined`        | `undefined` |
| `secondaryAction` | `secondaryaction` | Label of the optional secondary action.                                                                                                  | `string \| undefined`        | `undefined` |
| `styleValue`      | `stylevalue`      | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined` |


## Events

| Event            | Description                                                                                                 | Type               |
| ---------------- | ----------------------------------------------------------------------------------------------------------- | ------------------ |
| `primaryClick`   | Primary action activation while the displayed action is still current; emitted without a detail argument.   | `CustomEvent<any>` |
| `secondaryClick` | Secondary action activation while the displayed action is still current; emitted without a detail argument. | `CustomEvent<any>` |


## Slots

| Slot | Description                                                              |
| ---- | ------------------------------------------------------------------------ |
|      | Empty-state message between the component-owned icon and action buttons. |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-button](../button)

### Graph
```mermaid
graph TD;
  eui-empty-state --> eui-icon
  eui-empty-state --> eui-button
  eui-button --> eui-icon
  style eui-empty-state fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
