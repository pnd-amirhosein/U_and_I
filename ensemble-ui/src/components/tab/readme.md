# eui-tab



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                                                     | Type                                          | Default     |
| -------------- | --------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `collapse`     | `collapse`      |                                                                                                 | `boolean`                                     | `false`     |
| `data`         | --              |                                                                                                 | `TabData[]`                                   | `[]`        |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                        | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      |                                                                                                 | `boolean`                                     | `false`     |
| `nativeAttrs`  | --              |                                                                                                 | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                        | `boolean`                                     | `false`     |
| `selectedTab`  | `selectedtab`   | <span style="color:red">**[DEPRECATED]**</span> Use value for the selected tab index.<br/><br/> | `number`                                      | `0`         |
| `styleValue`   | `stylevalue`    |                                                                                                 | `string \| undefined`                         | `undefined` |
| `value`        | `value`         | Zero-based selected tab index. Uses legacy mutable behavior in v0.0.18.                         | `number \| undefined`                         | `undefined` |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                              | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event          | Description                                 | Type                  |
| -------------- | ------------------------------------------- | --------------------- |
| `itemSelected` |                                             | `CustomEvent<any>`    |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<number>` |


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
