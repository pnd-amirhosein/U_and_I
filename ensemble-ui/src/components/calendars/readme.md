# eui-month-card



<!-- Auto Generated Below -->


## Overview

Displays calendar dates and events across its supported calendar views.

## Properties

| Property           | Attribute          | Description                                                                                                                              | Type                                                                                               | Default                 |
| ------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------- |
| `calendarEvents`   | --                 | Calendar event records with startDate, dueDate and title, used to display events on intersecting local calendar days.                    | `CalendarEventType[]`                                                                              | `[]`                    |
| `calendarViewMode` | `calendarviewmode` | Calendar view granularity: year, month, week or day.                                                                                     | `CalendarViewEnum.day \| CalendarViewEnum.month \| CalendarViewEnum.week \| CalendarViewEnum.year` | `CalendarViewEnum.year` |
| `holidayEventType` | `holidayeventtype` | Holiday dataset selection: none, international, persian or both.                                                                         | `"both" \| "international" \| "none" \| "persian"`                                                 | `"none"`                |
| `interactive`      | `interactive`      | Enables calendar navigation or selection interactions for this component.                                                                | `boolean`                                                                                          | `true`                  |
| `nativeAttrs`      | --                 | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                                                       | `undefined`             |
| `selectedDate`     | --                 | Calendar navigation and selection context, initialized to the current date.                                                              | `Date`                                                                                             | `new Date()`            |
| `styleValue`       | `stylevalue`       | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                                                              | `undefined`             |


## Dependencies

### Depends on

- [eui-calendar-header](eui-calendar-body)
- [eui-year](eui-calendar-body)
- [eui-month-view](eui-calendar-body)
- [eui-week-view](eui-calendar-body)
- [eui-day-view](eui-calendar-body)

### Graph
```mermaid
graph TD;
  eui-calendar --> eui-calendar-header
  eui-calendar --> eui-year
  eui-calendar --> eui-month-view
  eui-calendar --> eui-week-view
  eui-calendar --> eui-day-view
  eui-calendar-header --> eui-calendar-navigator
  eui-calendar-header --> eui-dropdown
  eui-calendar-navigator --> eui-icon
  eui-dropdown --> eui-icon
  eui-dropdown --> eui-input
  eui-input --> eui-icon
  eui-year --> eui-month-card
  eui-day-view --> eui-month-card
  style eui-calendar fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
