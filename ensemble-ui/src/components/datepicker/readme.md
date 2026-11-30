# eui-datepicker



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute       | Description                              | Type                         | Default      |
| ------------------ | --------------- | ---------------------------------------- | ---------------------------- | ------------ |
| `date`             | --              |                                          | `Date`                       | `new Date()` |
| `defaultSelection` | --              |                                          | `Date \| null \| undefined`  | `undefined`  |
| `defaultValue`     | `defaultvalue`  |                                          | `string`                     | `''`         |
| `disabled`         | `disabled`      | Prevent user interaction.                | `boolean`                    | `false`      |
| `displayField`     | `displayfield`  |                                          | `string \| undefined`        | `undefined`  |
| `loading`          | `loading`       | Pending work; does not lock the control. | `boolean`                    | `false`      |
| `nativeAttrs`      | --              |                                          | `any \| string \| undefined` | `undefined`  |
| `noClearButton`    | `noclearbutton` |                                          | `boolean`                    | `false`      |
| `placeholder`      | `placeholder`   |                                          | `string`                     | `''`         |
| `readonly`         | `readonly`      | Allow reading without user modification. | `boolean`                    | `false`      |
| `styleValue`       | `stylevalue`    |                                          | `string \| undefined`        | `undefined`  |
| `suggestions`      | --              |                                          | `any[]`                      | `[]`         |
| `value`            | --              |                                          | `Date \| null \| undefined`  | `undefined`  |


## Events

| Event         | Description                                 | Type                        |
| ------------- | ------------------------------------------- | --------------------------- |
| `dateChanged` |                                             | `CustomEvent<Date>`         |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<Date \| null>` |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-decade-card](../calendars/eui-calendar-body)
- [eui-year-card](../calendars/eui-calendar-body)
- [eui-month-card](../calendars/eui-calendar-body)
- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-datepicker --> eui-icon
  eui-datepicker --> eui-decade-card
  eui-datepicker --> eui-year-card
  eui-datepicker --> eui-month-card
  eui-datepicker --> eui-input
  eui-input --> eui-icon
  style eui-datepicker fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
