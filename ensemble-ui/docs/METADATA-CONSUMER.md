# Metadata consumer contract

Ensemble UI 1.0.0 · manifest schema 1. Generated; do not edit.

Import JSON from `@ilecy/ensemble-ui/metadata/manifest.json` and public TypeScript interfaces from `@ilecy/ensemble-ui/metadata` (type-only). No Stencil source tree or framework runtime is needed to read the metadata.

## Contract

- `components` is the canonical registration catalog, including discovery, declared properties, source default expressions, events, methods, slots, tokens, styles and framework snippets. Supporting registrations are not independent showcase pages.
- `packageVersion` identifies the package that generated the metadata. Schema 1 fields remain backward-compatible; new optional fields first appear in 0.0.98. Consumers should check the schema and feature-detect optional fields.
- `typeCatalog` is keyed by `prop.documentation.declaredType`. Resolve `reference.name` using that same catalog. Arrays, unions, literal values, object fields, enums and records describe source structure. Optional fields are not equivalent to nullable fields. Recursive references must be traversed with a depth limit. Native and native-indexed types, any/unknown, and function signatures are not JSON validators or editable value contracts. Enum members retain both name and value; TypeScript enum assignments may require the exported enum type.
- `interactive` contains one authored recipe per primary component, curated controls and paths to editable slot text. A slot text path is an array of child indices from the recipe root; an empty path identifies the root itself and the slot label `default` denotes unnamed content. Each recipe uses the same source as the four existing framework examples. Property expressions are TypeScript source strings, **not executable data**. Do not evaluate them in a browser or accept arbitrary user code. A future consumer should supply reviewed factories/adapters, validate values, and implement controlled ownership and event actions explicitly.
- Control kinds and choices are sample-editor hints, not exhaustive accepted domains, validation rules or a promise of browser runtime behavior. JSON edits depend on the authored sample shape; a recipe may contain Date objects or callbacks. No UI, server, framework dependency or LAB-specific architecture is shipped by this contract.
- Defaults are declaration text, not evaluated runtime values; explicit event declarations are not an exhaustive native/bubbling event list. Use framework declarations and runtime contracts when implementing a real consumer.

## Component index

| Component | Role | Description | Props | Events | Methods | Slots | Example controls |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `eui-auto-complete` | primary | Suggests matching items as the user types, with application-provided asynchronous suggestions. | 13 | 2 | 4 | 0 | 5 |
| `eui-badge` | primary | Displays compact status, text, count or icon indicators. | 4 | 0 | 0 | 1 | 2 |
| `eui-breadcrumb` | primary | Displays a path of navigation items and reports item selection. | 3 | 1 | 0 | 0 | 1 |
| `eui-button` | primary | Triggers actions through a styled button with size, mode, variant, disabled and loading options. | 7 | 0 | 0 | 1 | 5 |
| `eui-calendar` | primary | Displays calendar dates and events across its supported calendar views. | 7 | 0 | 0 | 0 | 5 |
| `eui-calendar-header` | supporting | Displays calendar header controls for navigating dates and changing the view. | 5 | 2 | 0 | 0 | 0 |
| `eui-calendar-navigator` | supporting | Provides date navigation controls for the selected calendar view. | 5 | 1 | 0 | 0 | 0 |
| `eui-card` | primary | Groups content in a card with optional image and layout variations. | 5 | 0 | 0 | 1 | 2 |
| `eui-checkbox` | primary | Cycles through configurable checkbox states for selection and form input. | 13 | 1 | 0 | 1 | 6 |
| `eui-chips` | primary | Edits a collection of selected items with optional suggestions. | 14 | 2 | 4 | 0 | 6 |
| `eui-color-picker` | primary | Selects a color through a configurable picker interface. | 10 | 2 | 2 | 0 | 5 |
| `eui-datepicker` | primary | Selects a date through an editor and calendar popup. | 16 | 2 | 4 | 0 | 7 |
| `eui-day-view` | supporting | Displays a calendar day and its time-based event layout. | 10 | 1 | 0 | 0 | 0 |
| `eui-decade-card` | supporting | Displays a set of years for decade-level calendar selection. | 7 | 1 | 0 | 0 | 0 |
| `eui-dialogue` | primary | Presents a message with body and footer content in a dialogue. | 4 | 0 | 0 | 2 | 2 |
| `eui-dropdown` | primary | Selects an item from a supplied collection using an editor and popup list. | 17 | 2 | 4 | 0 | 8 |
| `eui-empty-state` | primary | Presents an empty-content message with optional icon and action buttons. | 5 | 2 | 0 | 1 | 2 |
| `eui-feed` | primary | Displays supplied feed entries using the selected feed presentation mode. | 4 | 0 | 0 | 0 | 1 |
| `eui-icon` | primary | Displays an icon by name and artwork variant from the EUI icon registry. | 4 | 0 | 0 | 0 | 2 |
| `eui-input` | primary | Edits a single-line input value with validation and interaction-state options. | 22 | 6 | 3 | 1 | 10 |
| `eui-knob` | primary | Displays a numeric value within a circular range indicator. | 6 | 0 | 0 | 0 | 4 |
| `eui-month-card` | supporting | Displays a compact month grid for date selection. | 9 | 1 | 0 | 0 | 0 |
| `eui-month-view` | supporting | Displays a month grid with calendar event membership. | 8 | 1 | 0 | 0 | 0 |
| `eui-paginator` | primary | Provides page selection controls for a collection split into pages. | 9 | 2 | 0 | 0 | 4 |
| `eui-progressbar` | primary | Displays determinate progress using a horizontal indicator. | 4 | 0 | 0 | 0 | 2 |
| `eui-radio` | primary | Displays a selectable radio option, commonly composed inside Radio Group. | 6 | 1 | 0 | 1 | 4 |
| `eui-radio-group` | primary | Coordinates selection among radio options and exposes the selected form value. | 14 | 2 | 0 | 1 | 5 |
| `eui-side-nav` | primary | Organizes navigation content into top, middle and bottom regions. | 5 | 0 | 0 | 3 | 3 |
| `eui-slider` | primary | Edits a numeric ratio through a slider track and thumb. | 11 | 2 | 0 | 0 | 5 |
| `eui-snackbar` | primary | Displays a notification with configurable visibility, duration and dismissal. | 9 | 1 | 0 | 0 | 5 |
| `eui-stat` | primary | Presents supplied statistical data in a compact layout. | 4 | 0 | 0 | 0 | 2 |
| `eui-stepper` | primary | Displays and selects steps in an ordered workflow. | 10 | 2 | 0 | 0 | 5 |
| `eui-tab` | primary | Displays tab choices and reports the selected tab. | 10 | 2 | 0 | 0 | 5 |
| `eui-textarea` | primary | Edits multiline text with validation and interaction-state options. | 21 | 6 | 3 | 1 | 9 |
| `eui-toggle` | primary | Selects an option from a supplied set using its index value. | 11 | 2 | 0 | 0 | 5 |
| `eui-tree` | primary | Displays hierarchical data with expandable and collapsible branches. | 4 | 0 | 0 | 0 | 1 |
| `eui-week-view` | supporting | Displays calendar days and time-based events for a week. | 9 | 1 | 0 | 0 | 0 |
| `eui-year` | supporting | Displays a year using calendar month grids. | 5 | 0 | 0 | 0 | 0 |
| `eui-year-card` | supporting | Displays month choices for a year-level calendar selection. | 6 | 1 | 0 | 0 | 0 |

## Further reference

- [Installation and migration](../installation.md)
- [Properties and defaults](PROPERTY-REFERENCE.md)
- [Events and methods](EVENT-METHOD-REFERENCE.md)
- [Slots and composition](SLOT-COMPOSITION-REFERENCE.md)
- [Tokens and styling](TOKEN-STYLE-REFERENCE.md)
- [Framework examples](FRAMEWORK-USAGE-REFERENCE.md)
- [Experimental playground](INTERACTIVE-PLAYGROUND.md)

## Maintainer workflow

Run `npm run generate:docs` to regenerate the manifest, example guide, installation tables and this index. Run `npm run verify:metadata` for read-only source parity and generated-guide checks. A fresh `npm run build` is still required to regenerate compiled Stencil documentation, wrappers and runtime artifacts. Static metadata verification is not browser or hydration certification. Historical reference guides contain authored behavioral explanations and are not rewritten by the generator.
