# eui-datepicker



<!-- Auto Generated Below -->


## Overview

Selects a date through an editor and calendar popup.

## Properties

| Property           | Attribute       | Description                                                                                                                              | Type                         | Default      |
| ------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------ |
| `date`             | --              | Legacy navigation and selection date; updates apply when managed selection is not enabled.                                               | `Date`                       | `new Date()` |
| `defaultSelection` | --              | Initial selected Date or null in uncontrolled managed selection mode.                                                                    | `Date \| null \| undefined`  | `undefined`  |
| `defaultValue`     | `defaultvalue`  | Legacy string property retained for compatibility; it does not initialize a managed Date selection. Use defaultSelection.                | `string`                     | `''`         |
| `disabled`         | `disabled`      | Prevent user interaction.                                                                                                                | `boolean`                    | `false`      |
| `displayField`     | `displayfield`  | Legacy display-field property retained for compatibility; managed date labels are derived from Dates.                                    | `string \| undefined`        | `undefined`  |
| `form`             | `form`          | ID of the associated native form, allowing association outside the form element.                                                         | `string \| undefined`        | `undefined`  |
| `loading`          | `loading`       | Pending work; does not lock the control.                                                                                                 | `boolean`                    | `false`      |
| `name`             | `name`          | Native form ownership; the editor itself never submits a query.                                                                          | `string \| undefined`        | `undefined`  |
| `nativeAttrs`      | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined` | `undefined`  |
| `noClearButton`    | `noclearbutton` | Hides the editor’s clear action without changing its accepted value.                                                                     | `boolean`                    | `false`      |
| `placeholder`      | `placeholder`   | Hint displayed when the text editor is empty; not a replacement for an accessible label.                                                 | `string`                     | `''`         |
| `readonly`         | `readonly`      | Allow reading without user modification.                                                                                                 | `boolean`                    | `false`      |
| `required`         | `required`      | Enables the component’s native required-value constraint; the accepted domain value determines validity.                                 | `boolean`                    | `false`      |
| `styleValue`       | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`        | `undefined`  |
| `suggestions`      | --              | Legacy mutable suggestions collection; cleared by Datepicker interactions rather than used as the calendar’s option source.              | `any[]`                      | `[]`         |
| `value`            | --              | Accepted selected Date or null. A defined initial value enables controlled ownership; invalid dates are treated as empty.                | `Date \| null \| undefined`  | `undefined`  |


## Events

| Event         | Description                                                                                                                                                                           | Type                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `dateChanged` | Legacy selection notification carrying a Date copy; emitted on date selection before any valueChange. Clearing uses valueChange instead.                                              | `CustomEvent<Date>`         |
| `valueChange` | Canonical notification carrying a proposed Date or null on clear when the accepted selection differs. Controlled ownership makes this a request rather than an automatic model write. | `CustomEvent<Date \| null>` |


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
