# eui-toggle



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                     | Type                                          | Default     |
| -------------- | --------------- | --------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `data`         | --              |                                                                 | `ToggleItem[]`                                | `[]`        |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                        | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      |                                                                 | `boolean`                                     | `false`     |
| `form`         | `form`          |                                                                 | `string \| undefined`                         | `undefined` |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query. | `string \| undefined`                         | `undefined` |
| `nativeAttrs`  | --              |                                                                 | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                        | `boolean`                                     | `false`     |
| `required`     | `required`      |                                                                 | `boolean`                                     | `false`     |
| `styleValue`   | `stylevalue`    |                                                                 | `string \| undefined`                         | `undefined` |
| `value`        | `value`         |                                                                 | `number`                                      | `0`         |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.              | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event          | Description                                 | Type                  |
| -------------- | ------------------------------------------- | --------------------- |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<number>` |
| `valueChanged` |                                             | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-toggle --> eui-icon
  style eui-toggle fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
