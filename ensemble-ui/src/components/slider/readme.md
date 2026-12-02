# eui-slider



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                     | Type                                          | Default     |
| -------------- | --------------- | --------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                        | `number \| undefined`                         | `undefined` |
| `disabled`     | `disabled`      | Prevent user interaction.                                       | `boolean`                                     | `false`     |
| `form`         | `form`          |                                                                 | `string \| undefined`                         | `undefined` |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query. | `string \| undefined`                         | `undefined` |
| `nativeAttrs`  | --              |                                                                 | `any \| string \| undefined`                  | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification.                        | `boolean`                                     | `false`     |
| `required`     | `required`      |                                                                 | `boolean`                                     | `false`     |
| `size`         | `size`          |                                                                 | `"lg" \| "md" \| "sm"`                        | `"md"`      |
| `styleValue`   | `stylevalue`    |                                                                 | `string \| undefined`                         | `undefined` |
| `value`        | `value`         |                                                                 | `number`                                      | `0`         |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.              | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event         | Description                                 | Type                  |
| ------------- | ------------------------------------------- | --------------------- |
| `change`      |                                             | `CustomEvent<number>` |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<number>` |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
