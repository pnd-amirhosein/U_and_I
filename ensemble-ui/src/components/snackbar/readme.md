# eui-snackbar



<!-- Auto Generated Below -->


## Overview

Displays a notification with configurable visibility, duration and dismissal.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                                                        | Default                     |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------- |
| `awakeTime`   | `awaketime`  | Automatic dismissal delay in milliseconds; nonpositive or nonfinite values disable the timer.                                            | `number`                                                    | `1000`                      |
| `dismiss`     | `dismiss`    | Shows the manual dismissal action when true.                                                                                             | `boolean`                                                   | `false`                     |
| `header`      | `header`     | Optional notification heading.                                                                                                           | `string \| undefined`                                       | `undefined`                 |
| `icon`        | `icon`       | Optional icon name overriding the notification’s variant artwork.                                                                        | `string \| undefined`                                       | `undefined`                 |
| `message`     | `message`    | Notification message text.                                                                                                               | `string`                                                    | `'Placeholder for message'` |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                | `undefined`                 |
| `open`        | `open`       | Application-owned visibility flag; dismissal requests do not assign this property.                                                       | `boolean`                                                   | `false`                     |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                       | `undefined`                 |
| `variant`     | `variant`    | Semantic notification color and default icon treatment.                                                                                  | `"danger" \| "info" \| "neutral" \| "success" \| "warning"` | `'info'`                    |


## Events

| Event        | Description                                                                                                                                      | Type                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `dismissing` | Dismissal request from the close action or elapsed timer, emitted without a detail argument at most once per open cycle; the consumer owns open. | `CustomEvent<void>` |


## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-button](../button)

### Graph
```mermaid
graph TD;
  eui-snackbar --> eui-icon
  eui-snackbar --> eui-button
  eui-button --> eui-icon
  style eui-snackbar fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
