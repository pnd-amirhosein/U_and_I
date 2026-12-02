# eui-radio-group



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                                             | Type                                          | Default        |
| -------------- | --------------- | --------------------------------------------------------------------------------------- | --------------------------------------------- | -------------- |
| `alignment`    | `alignment`     | <span style="color:red">**[DEPRECATED]**</span> Use orientation.<br/><br/>              | `"horizontal" \| "vertical"`                  | `"horizontal"` |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                | `null \| string \| undefined`                 | `undefined`    |
| `disabled`     | `disabled`      | Prevent user interaction.                                                               | `boolean`                                     | `false`        |
| `form`         | `form`          |                                                                                         | `string \| undefined`                         | `undefined`    |
| `name`         | `name`          | Native form ownership; the editor itself never submits a query.                         | `string \| undefined`                         | `undefined`    |
| `nativeAttrs`  | --              |                                                                                         | `any \| string \| undefined`                  | `undefined`    |
| `orientation`  | `orientation`   | Axis of the radio group; overrides alignment when supplied.                             | `"horizontal" \| "vertical" \| undefined`     | `undefined`    |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                | `boolean`                                     | `false`        |
| `required`     | `required`      |                                                                                         | `boolean`                                     | `false`        |
| `selected`     | `selected`      | <span style="color:red">**[DEPRECATED]**</span> Use value.<br/><br/>                    | `string \| undefined`                         | `undefined`    |
| `stacked`      | `stacked`       |                                                                                         | `boolean`                                     | `false`        |
| `styleValue`   | `stylevalue`    |                                                                                         | `string \| undefined`                         | `undefined`    |
| `value`        | `value`         | Selected radio value; null means no selection. Uses legacy mutable behavior in v0.0.18. | `null \| string \| undefined`                 | `undefined`    |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                      | `"controlled" \| "uncontrolled" \| undefined` | `undefined`    |


## Events

| Event         | Description                                 | Type                          |
| ------------- | ------------------------------------------- | ----------------------------- |
| `changed`     |                                             | `CustomEvent<string>`         |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<null \| string>` |


## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
