# eui-stepper



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                                                                                          | Type                                          | Default        |
| -------------- | --------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------- | -------------- |
| `currentStep`  | `current-step`  | <span style="color:red">**[DEPRECATED]**</span> Use value for the zero-based current step.<br/><br/> | `number`                                      | `0`            |
| `defaultValue` | `default-value` | Initial value for self-managed controls.                                                             | `number \| undefined`                         | `undefined`    |
| `disabled`     | `disabled`      | Prevent user interaction.                                                                            | `boolean`                                     | `false`        |
| `nativeAttrs`  | --              |                                                                                                      | `any \| string \| undefined`                  | `undefined`    |
| `orientation`  | `orientation`   |                                                                                                      | `"horizontal" \| "vertical"`                  | `"horizontal"` |
| `readonly`     | `readonly`      | Allow reading without user modification.                                                             | `boolean`                                     | `false`        |
| `steps`        | --              |                                                                                                      | `string[]`                                    | `[]`           |
| `styleValue`   | `stylevalue`    |                                                                                                      | `string \| undefined`                         | `undefined`    |
| `value`        | `value`         | Zero-based current step; steps.length represents completion.                                         | `number \| undefined`                         | `undefined`    |
| `valueMode`    | `value-mode`    | Explicit value ownership; fixed at initialization.                                                   | `"controlled" \| "uncontrolled" \| undefined` | `undefined`    |


## Events

| Event         | Description                                 | Type                  |
| ------------- | ------------------------------------------- | --------------------- |
| `stepSelect`  |                                             | `CustomEvent<number>` |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<number>` |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-badge](../badge)

### Graph
```mermaid
graph TD;
  eui-stepper --> eui-icon
  eui-stepper --> eui-badge
  style eui-stepper fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
