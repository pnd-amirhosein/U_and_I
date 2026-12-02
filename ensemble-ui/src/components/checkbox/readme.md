# eui-checkbox



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                     | Type                                                    | Default                                |
| -------------- | --------------- | --------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------- |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                        | `"false" \| "null" \| "partial" \| "true" \| undefined` | `undefined`                            |
| `disabled`     | `disabled`      | Prevent user interaction.                                       | `boolean`                                               | `false`                                |
| `form`         | `form`          |                                                                 | `string \| undefined`                                   | `undefined`                            |
| `mode`         | `mode`          |                                                                 | `"fill" \| "outline"`                                   | `"fill"`                               |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query. | `string \| undefined`                                   | `undefined`                            |
| `nativeAttrs`  | --              |                                                                 | `any \| string \| undefined`                            | `undefined`                            |
| `readonly`     | `readonly`      | Allow reading without user modification.                        | `boolean`                                               | `false`                                |
| `required`     | `required`      |                                                                 | `boolean`                                               | `false`                                |
| `size`         | `size`          |                                                                 | `"lg" \| "md" \| "sm"`                                  | `"md"`                                 |
| `states`       | --              |                                                                 | `CheckboxValue[]`                                       | `['null', 'false', 'partial', 'true']` |
| `styleValue`   | `stylevalue`    |                                                                 | `string \| undefined`                                   | `undefined`                            |
| `value`        | `value`         |                                                                 | `"false" \| "null" \| "partial" \| "true"`              | `'null'`                               |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.              | `"controlled" \| "uncontrolled" \| undefined`           | `undefined`                            |


## Events

| Event         | Description | Type                                                    |
| ------------- | ----------- | ------------------------------------------------------- |
| `valueChange` |             | `CustomEvent<"false" \| "null" \| "partial" \| "true">` |


## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-checkbox --> eui-icon
  style eui-checkbox fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
