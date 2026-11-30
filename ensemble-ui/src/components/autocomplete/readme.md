# eui-auto-complete



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute      | Description                                        | Type                                               | Default     |
| ------------------ | -------------- | -------------------------------------------------- | -------------------------------------------------- | ----------- |
| `defaultValue`     | --             | Initial uncontrolled selection.                    | `unknown`                                          | `undefined` |
| `displayField`     | `displayfield` |                                                    | `string \| undefined`                              | `undefined` |
| `fetchSuggestions` | --             |                                                    | `((query: string) => Promise<any[]>) \| undefined` | `undefined` |
| `nativeAttrs`      | --             |                                                    | `any \| string \| undefined`                       | `undefined` |
| `placeholder`      | `placeholder`  |                                                    | `string`                                           | `''`        |
| `styleValue`       | `stylevalue`   |                                                    | `string \| undefined`                              | `undefined` |
| `value`            | --             | Selected item; null clears. Set as a DOM property. | `unknown`                                          | `undefined` |


## Events

| Event          | Description                                 | Type                   |
| -------------- | ------------------------------------------- | ---------------------- |
| `itemSelected` |                                             | `CustomEvent<any>`     |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<unknown>` |


## Dependencies

### Depends on

- [eui-input](../input)
- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-auto-complete --> eui-input
  eui-auto-complete --> eui-icon
  eui-input --> eui-icon
  style eui-auto-complete fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
