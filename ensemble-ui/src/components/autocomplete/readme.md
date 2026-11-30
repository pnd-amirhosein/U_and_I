# eui-auto-complete



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute      | Description                                                | Type                                               | Default     |
| ------------------ | -------------- | ---------------------------------------------------------- | -------------------------------------------------- | ----------- |
| `defaultValue`     | --             | Initial uncontrolled selection.                            | `unknown`                                          | `undefined` |
| `disabled`         | `disabled`     | Prevent user interaction.                                  | `boolean`                                          | `false`     |
| `displayField`     | `displayfield` |                                                            | `string \| undefined`                              | `undefined` |
| `fetchSuggestions` | --             |                                                            | `((query: string) => Promise<any[]>) \| undefined` | `undefined` |
| `loading`          | `loading`      | Pending work; does not lock editable text/search controls. | `boolean`                                          | `false`     |
| `nativeAttrs`      | --             |                                                            | `any \| string \| undefined`                       | `undefined` |
| `placeholder`      | `placeholder`  |                                                            | `string`                                           | `''`        |
| `readonly`         | `readonly`     | Allow reading without user modification.                   | `boolean`                                          | `false`     |
| `styleValue`       | `stylevalue`   |                                                            | `string \| undefined`                              | `undefined` |
| `value`            | --             | Selected item; null clears. Set as a DOM property.         | `unknown`                                          | `undefined` |


## Events

| Event          | Description                                 | Type                   |
| -------------- | ------------------------------------------- | ---------------------- |
| `itemSelected` |                                             | `CustomEvent<any>`     |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<unknown>` |


## Dependencies

### Depends on

- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-auto-complete --> eui-input
  eui-input --> eui-icon
  style eui-auto-complete fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
