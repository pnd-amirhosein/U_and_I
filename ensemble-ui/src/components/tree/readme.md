# eui-tree



<!-- Auto Generated Below -->


## Overview

Displays hierarchical data with expandable and collapsible branches.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                         | Default     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `collapse`    | `collapse`   | Enables expandable/collapsible branches; expandable nodes use their id.                                                                  | `boolean`                    | `false`     |
| `data`        | --           | Hierarchical tree nodes with Title, optional id, Action callback and Children.                                                           | `TreeData[]`                 | `[]`        |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined` |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-tree --> eui-icon
  style eui-tree fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
