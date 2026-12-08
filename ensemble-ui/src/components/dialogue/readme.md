# eui-dialogue



<!-- Auto Generated Below -->


## Overview

Presents a message with body and footer content in a dialogue.

## Properties

| Property        | Attribute       | Description                                                                                                                              | Type                                                        | Default      |
| --------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------ |
| `headerMessage` | `headermessage` | Text displayed in the dialogue heading.                                                                                                  | `string`                                                    | `"MESSAGE!"` |
| `nativeAttrs`   | --              | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                | `undefined`  |
| `styleValue`    | `stylevalue`    | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                       | `undefined`  |
| `variant`       | `variant`       | Semantic color treatment for the dialogue.                                                                                               | `"danger" \| "info" \| "primary" \| "success" \| "warning"` | `'primary'`  |


## Slots

| Slot       | Description                                                     |
| ---------- | --------------------------------------------------------------- |
| `"body"`   | Main message or application-owned content below the heading.    |
| `"footer"` | Application-owned actions or supporting content below the body. |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-dialogue --> eui-icon
  style eui-dialogue fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
