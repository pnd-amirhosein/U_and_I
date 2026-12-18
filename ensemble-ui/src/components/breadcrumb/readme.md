# eui-breadcrumb



<!-- Auto Generated Below -->


## Overview

Displays a path of navigation items and reports item selection.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                            | Default     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------- |
| `data`        | --           | Ordered breadcrumb entries with id, title and optional icon/action.                                                                      | `BreadcrumbData[] \| undefined` | `undefined` |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`    | `undefined` |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`           | `undefined` |


## Events

| Event       | Description                                                                      | Type                          |
| ----------- | -------------------------------------------------------------------------------- | ----------------------------- |
| `itemClick` | Activated breadcrumb record, emitted after its optional action callback returns. | `CustomEvent<BreadcrumbData>` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-breadcrumb --> eui-icon
  style eui-breadcrumb fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
