# eui-paginator



<!-- Auto Generated Below -->


## Properties

| Property             | Attribute            | Description                                                                               | Type                         | Default     |
| -------------------- | -------------------- | ----------------------------------------------------------------------------------------- | ---------------------------- | ----------- |
| `defaultCurrentPage` | `defaultcurrentpage` | <span style="color:red">**[DEPRECATED]**</span> Use value for the current page.<br/><br/> | `number`                     | `1`         |
| `disabled`           | `disabled`           |                                                                                           | `boolean`                    | `false`     |
| `nativeAttrs`        | --                   |                                                                                           | `any \| string \| undefined` | `undefined` |
| `styleValue`         | `stylevalue`         |                                                                                           | `string \| undefined`        | `undefined` |
| `totalPages`         | `totalpages`         |                                                                                           | `number`                     | `1`         |
| `value`              | `value`              | One-based current page. Uses legacy mutable behavior in v0.0.18.                          | `number \| undefined`        | `undefined` |


## Events

| Event         | Description | Type               |
| ------------- | ----------- | ------------------ |
| `currentPage` |             | `CustomEvent<any>` |


## Dependencies

### Depends on

- [eui-icon](../icon)

### Graph
```mermaid
graph TD;
  eui-paginator --> eui-icon
  style eui-paginator fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------

*Built with [StencilJS](https://stenciljs.com/)*
