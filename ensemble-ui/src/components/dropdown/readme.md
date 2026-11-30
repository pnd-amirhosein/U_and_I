# eui-dropdown



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute       | Description                                                | Type                         | Default     |
| ------------------ | --------------- | ---------------------------------------------------------- | ---------------------------- | ----------- |
| `compact`          | `compact`       |                                                            | `boolean \| undefined`       | `false`     |
| `data`             | --              |                                                            | `any[]`                      | `[]`        |
| `defaultSelection` | --              | Initial uncontrolled selection.                            | `unknown`                    | `undefined` |
| `defaultValue`     | `defaultvalue`  |                                                            | `string`                     | `''`        |
| `disabled`         | `disabled`      | Prevent user interaction.                                  | `boolean`                    | `false`     |
| `displayField`     | `displayfield`  |                                                            | `string \| undefined`        | `undefined` |
| `loading`          | `loading`       | Pending work; does not lock editable text/search controls. | `boolean`                    | `false`     |
| `nativeAttrs`      | --              |                                                            | `any \| string \| undefined` | `undefined` |
| `noClearButton`    | `noclearbutton` |                                                            | `boolean`                    | `false`     |
| `placeholder`      | `placeholder`   |                                                            | `string`                     | `''`        |
| `readonly`         | `readonly`      | Allow reading without user modification.                   | `boolean`                    | `false`     |
| `styleValue`       | `stylevalue`    |                                                            | `string \| undefined`        | `undefined` |
| `suggestions`      | --              |                                                            | `any[]`                      | `[]`        |
| `value`            | --              | Selected item; null clears. Set as a DOM property.         | `unknown`                    | `undefined` |


## Events

| Event          | Description                                 | Type                   |
| -------------- | ------------------------------------------- | ---------------------- |
| `itemSelected` |                                             | `CustomEvent<any>`     |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<unknown>` |


## Dependencies

### Used by

 - [eui-calendar-header](../calendars/eui-calendar-body)

### Depends on

- [eui-icon](../icon)
- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-dropdown --> eui-icon
  eui-dropdown --> eui-input
  eui-input --> eui-icon
  eui-calendar-header --> eui-dropdown
  style eui-dropdown fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
