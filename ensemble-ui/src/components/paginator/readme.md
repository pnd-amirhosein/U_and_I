# eui-paginator



<!-- Auto Generated Below -->


## Properties

| Property             | Attribute            | Description                                                                               | Type                                          | Default     |
| -------------------- | -------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------- | ----------- |
| `defaultCurrentPage` | `defaultcurrentpage` | <span style="color:red">**[DEPRECATED]**</span> Use value for the current page.<br/><br/> | `number`                                      | `1`         |
| `defaultValue`       | `default-value`      | Initial value for self-managed controls.                                                  | `number \| undefined`                         | `undefined` |
| `disabled`           | `disabled`           |                                                                                           | `boolean`                                     | `false`     |
| `nativeAttrs`        | --                   |                                                                                           | `any \| string \| undefined`                  | `undefined` |
| `readonly`           | `readonly`           | Allow reading without user modification.                                                  | `boolean`                                     | `false`     |
| `styleValue`         | `stylevalue`         |                                                                                           | `string \| undefined`                         | `undefined` |
| `totalPages`         | `totalpages`         |                                                                                           | `number`                                      | `1`         |
| `value`              | `value`              | One-based current page. Uses legacy mutable behavior in v0.0.18.                          | `number \| undefined`                         | `undefined` |
| `valueMode`          | `value-mode`         | Explicit value ownership; fixed at initialization.                                        | `"controlled" \| "uncontrolled" \| undefined` | `undefined` |


## Events

| Event         | Description                                 | Type                  |
| ------------- | ------------------------------------------- | --------------------- |
| `currentPage` |                                             | `CustomEvent<any>`    |
| `valueChange` | User-originated change to the domain value. | `CustomEvent<number>` |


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
