# ensemble-button

examples:

<eui-button size="sm" variant="primary">Small Primary</eui-button>
<eui-button size="lg" variant="danger">Large Danger</eui-button>
<eui-button size="2xl" variant="success" disabled>Disabled Success</eui-button>




<!-- Auto Generated Below -->


## Properties

| Property      | Attribute    | Description                               | Type                                                                     | Default     |
| ------------- | ------------ | ----------------------------------------- | ------------------------------------------------------------------------ | ----------- |
| `disabled`    | `disabled`   | Prevent user interaction.                 | `boolean`                                                                | `false`     |
| `loading`     | `loading`    | Pending action; blocks repeat activation. | `boolean`                                                                | `false`     |
| `mode`        | `mode`       |                                           | `"normal" \| "outline" \| "text-button"`                                 | `"normal"`  |
| `nativeAttrs` | --           |                                           | `any \| string \| undefined`                                             | `undefined` |
| `size`        | `size`       |                                           | `"lg" \| "md" \| "sm"`                                                   | `"md"`      |
| `styleValue`  | `stylevalue` |                                           | `string \| undefined`                                                    | `undefined` |
| `variant`     | `variant`    |                                           | `"danger" \| "info" \| "neutral" \| "primary" \| "success" \| "warning"` | `'primary'` |


## Slots

| Slot | Description      |
| ---- | ---------------- |
|      | The default slot |


## Dependencies

### Used by

 - [eui-empty-state](../empty-state)
 - [eui-snackbar](../snackbar)

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-button --> eui-icon
  eui-empty-state --> eui-button
  eui-snackbar --> eui-button
  style eui-button fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
