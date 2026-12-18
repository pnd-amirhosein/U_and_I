# eui-feed



<!-- Auto Generated Below -->


## Overview

Displays supplied feed entries using the selected feed presentation mode.

## Properties

| Property      | Attribute    | Description                                                                                                                              | Type                                                                          | Default                                                                    |
| ------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `data`        | --           | Feed entries with Title, description and optional icon, avatar, dates and career information.                                            | `FeedData[]`                                                                  | `[{ Title: "placeholder", description: "A placeholder description for" }]` |
| `mode`        | `mode`       | Feed presentation: timeLine, events, comment or career.                                                                                  | `FeedMode.career \| FeedMode.comment \| FeedMode.events \| FeedMode.timeLine` | `FeedMode.timeLine`                                                        |
| `nativeAttrs` | --           | Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. | `any \| string \| undefined`                                                  | `undefined`                                                                |
| `styleValue`  | `stylevalue` | Inline CSS declaration string applied to the component’s rendered element.                                                               | `string \| undefined`                                                         | `undefined`                                                                |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-feed --> eui-icon
  style eui-feed fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
