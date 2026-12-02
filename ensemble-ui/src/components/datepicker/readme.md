# eui-datepicker



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute       | Description                                                     | Type                         | Default      |
| ------------------ | --------------- | --------------------------------------------------------------- | ---------------------------- | ------------ |
| `date`             | --              |                                                                 | `Date`                       | `new Date()` |
| `defaultSelection` | --              |                                                                 | `Date \| null \| undefined`  | `undefined`  |
| `defaultValue`     | `defaultvalue`  |                                                                 | `string`                     | `''`         |
| `disabled`         | `disabled`      | Prevent user interaction.                                       | `boolean`                    | `false`      |
| `displayField`     | `displayfield`  |                                                                 | `string \| undefined`        | `undefined`  |
| `form`             | `form`          |                                                                 | `string \| undefined`        | `undefined`  |
| `loading`          | `loading`       | Pending work; does not lock the control.                        | `boolean`                    | `false`      |
| `name`             | `name`          | Native form ownership; the editor itself never submits a query. | `string \| undefined`        | `undefined`  |
| `nativeAttrs`      | --              |                                                                 | `any \| string \| undefined` | `undefined`  |
| `noClearButton`    | `noclearbutton` |                                                                 | `boolean`                    | `false`      |
| `placeholder`      | `placeholder`   |                                                                 | `string`                     | `''`         |
| `readonly`         | `readonly`      | Allow reading without user modification.                        | `boolean`                    | `false`      |
| `required`         | `required`      |                                                                 | `boolean`                    | `false`      |
| `styleValue`       | `stylevalue`    |                                                                 | `string \| undefined`        | `undefined`  |
| `suggestions`      | --              |                                                                 | `any[]`                      | `[]`         |
| `value`            | --              |                                                                 | `Date \| null \| undefined`  | `undefined`  |


## Events

| Event         | Description                                 | Type                        |
| ------------- | ------------------------------------------- | --------------------------- |
| `dateChanged` |                                             | `CustomEvent<Date>`         |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<Date \| null>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection and close the popup.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close the popup and dispose its resources, even when locked.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the popup if available; repeated calls leave an open popup unchanged.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the internal text control when enabled.

#### Returns

Type: `Promise<void>`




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
