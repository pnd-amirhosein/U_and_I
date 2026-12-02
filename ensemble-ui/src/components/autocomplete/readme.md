# eui-auto-complete



<!-- Auto Generated Below -->


## Properties

| Property           | Attribute      | Description                                                     | Type                                               | Default     |
| ------------------ | -------------- | --------------------------------------------------------------- | -------------------------------------------------- | ----------- |
| `defaultValue`     | --             | Initial uncontrolled selection.                                 | `unknown`                                          | `undefined` |
| `disabled`         | `disabled`     | Prevent user interaction.                                       | `boolean`                                          | `false`     |
| `displayField`     | `displayfield` |                                                                 | `string \| undefined`                              | `undefined` |
| `fetchSuggestions` | --             |                                                                 | `((query: string) => Promise<any[]>) \| undefined` | `undefined` |
| `form`             | `form`         |                                                                 | `string \| undefined`                              | `undefined` |
| `loading`          | `loading`      | Pending work; does not lock editable text/search controls.      | `boolean`                                          | `false`     |
| `name`             | `name`         | Native form ownership; the editor itself never submits a query. | `string \| undefined`                              | `undefined` |
| `nativeAttrs`      | --             |                                                                 | `any \| string \| undefined`                       | `undefined` |
| `placeholder`      | `placeholder`  |                                                                 | `string`                                           | `''`        |
| `readonly`         | `readonly`     | Allow reading without user modification.                        | `boolean`                                          | `false`     |
| `required`         | `required`     |                                                                 | `boolean`                                          | `false`     |
| `styleValue`       | `stylevalue`   |                                                                 | `string \| undefined`                              | `undefined` |
| `value`            | --             | Selected item; null clears. Set as a DOM property.              | `unknown`                                          | `undefined` |


## Events

| Event          | Description                                 | Type                   |
| -------------- | ------------------------------------------- | ---------------------- |
| `itemSelected` |                                             | `CustomEvent<any>`     |
| `valueChange`  | User-originated change to the domain value. | `CustomEvent<unknown>` |


## Methods

### `clearValue() => Promise<void>`

Request an empty selection and cancel outstanding suggestion work.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Close suggestions and invalidate any pending fetch.

#### Returns

Type: `Promise<void>`



### `open() => Promise<void>`

Fetch suggestions for the current query unless already open or fetching.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Focus the internal text control when enabled.

#### Returns

Type: `Promise<void>`




## Dependencies

### Depends on

- [eui-input](../input)

### Graph
```mermaid
graph TD;
  eui-auto-complete --> eui-input
  eui-input --> eui-icon
  style eui-auto-complete fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
