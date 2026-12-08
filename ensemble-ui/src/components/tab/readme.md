# eui-tab



<!-- Auto Generated Below -->


## Overview

Displays tab choices and reports the selected tab.

## Properties

| Property       | Attribute       | Description                                                                                                                                                                     | Type                                          | Default     |
| -------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `collapse`     | `collapse`      | Collapses the titles of unselected tabs.                                                                                                                                        | `boolean`                                     | `false`     |
| `data`         | --              | Tab descriptors with title, optional icon and badgeCounter; legacy Title and Icon names are also accepted.                                                                      | `TabData[]`                                   | `[]`        |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                                                                                                        | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      | Prevents user activation and value changes; external property writes remain available.                                                                                          | `boolean`                                     | `false`     |
| `nativeAttrs`  | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence.                                        | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                                                                                                        | `boolean`                                     | `false`     |
| `selectedTab`  | `selectedtab`   | <span style="color:red">**[DEPRECATED]**</span> Use value for the selected tab index.<br/><br/>Legacy zero-based tab index; the canonical value takes precedence when supplied. | `number`                                      | `0`         |
| `styleValue`   | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                                                                      | `string \| undefined`                         | `undefined` |
| `value`        | `value`         | Zero-based selected tab index. Uses legacy mutable behavior in v0.0.18.                                                                                                         | `number \| undefined`                         | `undefined` |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                                                                                              | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event          | Description                                                                                                                                                        | Type                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| `itemSelected` | Legacy tab activation carrying a zero-based index; precedes valueChange when the selected index differs.                                                           | `CustomEvent<any>`    |
| `valueChange`  | Canonical notification carrying the proposed zero-based tab index when it differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-badge](../badge)

### Graph
```mermaid
graph TD;
  eui-tab --> eui-icon
  eui-tab --> eui-badge
  style eui-tab fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
