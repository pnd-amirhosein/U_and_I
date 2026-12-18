# eui-paginator



<!-- Auto Generated Below -->


## Overview

Provides page selection controls for a collection split into pages.

## Properties

| Property             | Attribute            | Description                                                                                                                                                                        | Type                                          | Default     |
| -------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `defaultCurrentPage` | `defaultcurrentpage` | <span style="color:red">**[DEPRECATED]**</span> Use value for the current page.<br/><br/>Legacy initial one-based page number; defaultValue takes precedence in uncontrolled mode. | `number`                                      | `1`         |
| `defaultValue`       | `default-value`      | Initial value for self-managed controls.                                                                                                                                           | `number \| undefined`                         | `undefined` |
| `disabled`           | `disabled`           | Prevents user activation and value changes; external property writes remain available.                                                                                             | `boolean`                                     | `false`     |
| `nativeAttrs`        | --                   | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence.                                           | `any \| string \| undefined`                  | `undefined` |
| `readonly`           | `readonly`           | Allow reading without user modification.                                                                                                                                           | `boolean`                                     | `false`     |
| `styleValue`         | `stylevalue`         | Inline CSS declaration string applied to the component’s rendered element.                                                                                                         | `string \| undefined`                         | `undefined` |
| `totalPages`         | `totalpages`         | Total page count; normalized to an integer of at least one.                                                                                                                        | `number`                                      | `1`         |
| `value`              | `value`              | One-based current page. Uses legacy mutable behavior in v0.0.18.                                                                                                                   | `number \| undefined`                         | `undefined` |
| `valueMode`          | `value-mode`         | Explicit value ownership; fixed at initialization.                                                                                                                                 | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event         | Description                                                                                                                                                               | Type                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `currentPage` | Legacy valid page activation, carrying a one-based page number even if already selected; precedes valueChange when the page differs.                                      | `CustomEvent<any>`    |
| `valueChange` | Canonical notification carrying the proposed valid one-based page number when it differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-paginator --> eui-icon
  style eui-paginator fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
