# eui-chips



<!-- Auto Generated Below -->


## Properties

| Property       | Attribute      | Description                                                     | Type                         | Default     |
| -------------- | -------------- | --------------------------------------------------------------- | ---------------------------- | ----------- |
| `data`         | --             |                                                                 | `any[]`                      | `[]`        |
| `defaultValue` | --             |                                                                 | `undefined \| unknown[]`     | `undefined` |
| `disabled`     | `disabled`     | Prevent user interaction.                                       | `boolean`                    | `false`     |
| `displayField` | `displayfield` |                                                                 | `string \| undefined`        | `undefined` |
| `form`         | `form`         |                                                                 | `string \| undefined`        | `undefined` |
| `loading`      | `loading`      | Pending work; does not lock editable text/search controls.      | `boolean`                    | `false`     |
| `name`         | `name`         | Native form ownership; the editor itself never submits a query. | `string \| undefined`        | `undefined` |
| `nativeAttrs`  | --             |                                                                 | `any \| string \| undefined` | `undefined` |
| `placeholder`  | `placeholder`  |                                                                 | `string`                     | `''`        |
| `readonly`     | `readonly`     | Allow reading without user modification.                        | `boolean`                    | `false`     |
| `required`     | `required`     |                                                                 | `boolean`                    | `false`     |
| `styleValue`   | `stylevalue`   |                                                                 | `string \| undefined`        | `undefined` |
| `suggestions`  | --             |                                                                 | `any[]`                      | `[]`        |
| `value`        | --             |                                                                 | `undefined \| unknown[]`     | `undefined` |


## Events

| Event          | Description                                 | Type                     |
| -------------- | ------------------------------------------- | ------------------------ |
| `itemSelected` |                                             | `CustomEvent<any>`       |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<unknown[]>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection array, not merely an empty search query.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close both owned popups without changing the selection.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Open the suggestions list (not the selected-items counter menu).

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the search input when enabled.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-icon](../icon)
- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-chips --> eui-icon
  eui-chips --> eui-input
  eui-input --> eui-icon
  style eui-chips fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
