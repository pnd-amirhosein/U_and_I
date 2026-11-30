# eui-color-picker



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute       | Description                              | Type                                | Default     |
| -------------- | --------------- | ---------------------------------------- | ----------------------------------- | ----------- |
| `defaultValue` | `default-value` |                                          | `string \| undefined`               | `undefined` |
| `disabled`     | `disabled`      | Prevent user interaction.                | `boolean`                           | `false`     |
| `mode`         | `mode`          |                                          | `"compact" \| "full" \| "standard"` | `"compact"` |
| `nativeAttrs`  | --              |                                          | `any \| string \| undefined`        | `undefined` |
| `readonly`     | `readonly`      | Allow reading without user modification. | `boolean`                           | `false`     |
| `styleValue`   | `stylevalue`    |                                          | `string \| undefined`               | `undefined` |
| `value`        | `value`         |                                          | `string \| undefined`               | `undefined` |


## Events

| Event         | Description                                 | Type                  |
| ------------- | ------------------------------------------- | --------------------- |
| `changed`     |                                             | `CustomEvent<string>` |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<string>` |


## Methods

### `close() => Promise<void>`

Close the editor and discard its unconfirmed draft.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the editor using the last confirmed color.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-color-picker --> eui-icon
  style eui-color-picker fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
