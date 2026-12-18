# eui-year



<!-- Auto Generated Below -->


## Overview

Displays month choices for a year-level calendar selection.

## Properties

| Property           | Attribute          | Description                                                                                                                              | Type                                               | Default     |
| ------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------- |
| `holidayEventType` | `holidayeventtype` | Holiday dataset selection: none, international, persian or both.                                                                         | `"both" \| "international" \| "none" \| "persian"` | `"none"`    |
| `interactive`      | `interactive`      | Enables calendar navigation or selection interactions for this component.                                                                | `boolean`                                          | `true`      |
| `nativeAttrs`      | --                 | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                       | `undefined` |
| `selectedDate`     | --                 | Date used to derive the displayed year and current month.                                                                                | `Date \| undefined`                                | `undefined` |
| `showHeader`       | `show-header`      | Displays the card’s heading when true.                                                                                                   | `boolean`                                          | `true`      |
| `styleValue`       | `stylevalue`       | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                              | `undefined` |


## Events

| Event        | Description                                                                                          | Type                |
| ------------ | ---------------------------------------------------------------------------------------------------- | ------------------- |
| `monthClick` | Supporting year card notification carrying a copy of the selected valid month date when interactive. | `CustomEvent<Date>` |


## Dependencies

### Used by

 - [eui-datepicker](../../datepicker)

### Graph
```mermaid
graph TD;
  eui-datepicker --> eui-year-card
  style eui-year-card fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
