# Ensemble UI public API audit

EUI-3.01 | source baseline v0.0.16 | included in v0.0.17

See [v0.0.18 property migration](../API-MIGRATION-0.0.18.md) and [v0.0.19 event migration](../API-MIGRATION-0.0.19.md) and [v0.0.20 value ownership migration](../API-MIGRATION-0.0.20.md) and [v0.0.21 interaction state migration](../API-MIGRATION-0.0.21.md) and [v0.0.23 validation migration](../API-MIGRATION-0.0.23.md) and [v0.0.24 public methods migration](../API-MIGRATION-0.0.24.md) for changes since this historical snapshot.

For the final Phase 3 comparison and current declaration counts, see [v0.0.25 compatibility review](../API-MIGRATION-0.0.25.md). This historical inventory is intentionally not rewritten.

## Scope and method

Reconstructed the supplied original archive plus the delivered patches through v0.0.16. Parsed handwritten TSX with the TypeScript AST to inventory `@Component`, `@Prop`, `@Event`, `@Method`, literal JSX slots and explicit `new CustomEvent(...)` expressions. The following is a source declaration snapshot, not compiled runtime metadata. Types omitted in source are shown as inferred declarations, not resolved type-checker results. `!` is a definite assignment assertion, not a claim of runtime requiredness. Defaults are source expressions, not evaluated values. The audit includes calendar building blocks because they are registered custom elements; it does not assert every tag is intended as a primary end-user component. Native bubbled events, delegated child events, DOM inherited APIs and dynamic slots are not exhaustively represented. No `@Method` declarations were found. Existing built declarations may be stale and were not used as authority.

| Measure | Count |
| --- | ---: |
| Registered components | 39 |
| Decorated props (including repeated shared props) | 234 |
| Decorated events (including repeated names) | 36 |
| Decorated methods | 0 |
| Distinct slot entries per component, summed | 14 |
| Explicit CustomEvent name occurrences, unique per component | 3 |

## Prioritized migration findings

| Source area | Observed behavior | Next action |
| --- | --- | --- |
| Input / Textarea | `value` is mutable string. `change` forwards a native event via emitter for native change, but numeric buttons emit `{ value }`. `clear` emits null; key events forward native events. Manual synthetic blur bubbles. | 3.03: additive typed `valueChange`, preserve each legacy payload/timing. 3.05: block custom actions in disabled/readonly mode. 3.06: separate validation state and alert configuration. |
| Input / Textarea | Both expose `showClear` and `noClearButton`; Input alone exposes `compact`. Textarea retains password/number-related behavior despite native textarea semantics. | 3.02: document precedence and density; audit applicability before removing anything. |
| Checkbox | String union with four states, default `'null'`, configurable `states`, `valueChange` plus manual bubbling `change` without detail. | Preserve string states and existing event; validate state configurations later. |
| Radio / Radio Group | Item `value` identifies a radio; `checked` is mutable; group `selected` is mutable and emits `changed` with string. | 3.02–3.04: group value alias, preserve item semantics and existing events. |
| Dropdown | `defaultValue` is display text and watched; `itemSelected` emits original selected object/value. `suggestions` is a public prop used as internal mutable data. | Keep legacy text default separate from canonical selected value; review internal suggestions and clear notification. |
| Autocomplete | No public selected value or query prop; `fetchSuggestions` returns Promise<any[]>; `itemSelected` emits original item; loading is internal. | Distinguish query from selected item; retain callback and legacy payload. |
| Chips | Internal `selectedChips` array; declared `itemSelected` emission is commented out. Angular showcases subscribe to it. | New typed collection change event and value contract; do not claim legacy emission already works. |
| Slider / Progressbar / Knob | Slider and Progressbar use 0–1 ratios; Slider emits rounded number on drag and watches external value; Knob uses min/max domain. | Preserve units; do not convert to percent or add change events to display-only components. |
| Paginator | `defaultCurrentPage` watched and assigned internally, one-based; `currentPage` event typed any but emits number. | 3.02–3.04: canonical value alias and typed event without changing existing defaults, payload or page numbering. |
| Tab / Toggle / Stepper | Tab `selectedTab` initialized once, event `itemSelected` emits index; Toggle mutable `value` emits `valueChanged`; Stepper `currentStep` and `stepSelect` index. | Preserve zero-based indexing and Stepper completed sentinel; align value ownership and events where semantically equivalent. |
| Datepicker | `date: Date` initializes month/year; `defaultValue` watcher and initialization contain commented assignments; `dateChanged` emits Date on day selection; clear does not emit a new date. | Define selected date vs display value and empty selection; legacy date/default behavior needs tests before change. |
| Calendar | Parent uses `selectedDate` / `calendarViewMode` at initialization, no own decorated events; header/navigator and views have date/view/day/month/year events. | Distinguish navigation vs selection; inspect bubbled child events and external sync before standardization. |
| Color Picker | No public color value; `changed` emits confirmed hex string, cancel restores previous color. | Add canonical value contract only after clarifying draft and confirmed color ownership. |
| Button / dialogue / snackbar / empty state | Button uses native button and forwarded attrs; Dialogue has body/footer slots and no own open API; Snackbar `open` and `dismissing` (void); Empty State primary/secondary events lack explicit type. | Avoid unnecessary `value` APIs on action/display components; specify void event and visibility/method behavior only where justified. |
| All components | `styleValue` and `nativeAttrs` repeated in each component, custom camelCase attribute aliases present. Some props and events use `any`. | Preserve escape hatches; canonical naming and type migrations need wrapper and native attribute regression tests. |
| Shared records | `FeedData.Title`, `CareerData.Title`, `TabData.Title`/`Icon`, `TreeData.Title`/`Action`/`Children` versus lower-case fields elsewhere. | Add compatibility-aware camelCase support only after reviewing real data consumers. |

## Compatibility evidence from supplied showcases

The Angular wrapper and direct Angular Web showcases bind Checkbox `(valueChange)` and read `$event.detail`, Slider `(change)` with a numeric `$event.detail`, Paginator `(currentPage)` with `defaultCurrentPage`, Datepicker `(dateChanged)` and Dropdown/Autocomplete/Chips `(itemSelected)`. These examples establish compatibility risks, not proof of correct runtime behavior. The four showcase apps and generated adapters require fresh verification during each subsequent migration. No showcase changes in v0.0.17.

## Complete declaration inventory

Decorator options are listed when explicit. Existing native/custom event behavior is described separately above; the inventory does not imply a declared event is emitted. All paths are relative to the library root.

### `eui-auto-complete`

Source: `src/components/autocomplete/autocomplete.tsx`

```ts
@Prop() placeholder: string = '';
@Prop({ attribute: "fetchSuggestions" }) fetchSuggestions?: (query: string) => Promise<any[]>;
@Prop({ attribute: "displayField" }) displayField?: string;
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Event() itemSelected?: EventEmitter<any>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-badge`

Source: `src/components/badge/badge.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() type: 'blank' | 'icon' | 'number' | 'text-icon' | 'text' = 'blank';
@Prop() color: 'primary' | 'success' | 'warning' | 'danger' | 'outline' | 'outline-filled' | 'pending' = 'primary';
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-breadcrumb`

Source: `src/components/breadcrumb/breadcrumb.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() data?: BreadcrumbData[] = undefined;
@Event() itemClick?: EventEmitter<BreadcrumbData>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-button`

Source: `src/components/button/button.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() size: "sm" | "md" | "lg" = "md";
@Prop() variant: 'primary' | 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'primary';
@Prop() mode: "normal" | "outline" | "text-button" = "normal";
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-calendar`

Source: `src/components/calendars/eui-calendar.tsx`

```ts
@Prop({ attribute: "selectedDate" }) selectedDate: Date = new Date();
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-calendar-header`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-header.tsx`

```ts
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;
@Event() dateChange?: EventEmitter<Date>;
@Event() viewChange?: EventEmitter<CalendarViewEnum>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-calendar-navigator`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-navigator.tsx`

```ts
@Prop({ attribute: "selectedDate" }) selectedDate: Date = new Date();
@Prop() interactive: boolean = true;
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;
@Event() dateChange?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-card`

Source: `src/components/card/card.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() img: string = "";
@Prop() orientation: "horizontal" | "vertical" = "vertical";
@Prop() mode: "classic" | "belt" | "lollipop" | "gem" | "flag" = 'classic';
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-checkbox`

Source: `src/components/checkbox/checkbox.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ mutable: true }) value: 'null' | 'false' | 'partial' | 'true' = 'null';
@Prop() states: Array<'null' | 'false' | 'partial' | 'true'> = ['null', 'false', 'partial', 'true'];
@Prop() size: "sm" | "md" | "lg" = "md";
@Prop() mode: "fill" | "outline" = "fill";
@Event() valueChange!: EventEmitter<'null' | 'false' | 'partial' | 'true'>;
```

Slots: `(default)`. Explicit CustomEvent names: `'change'`.

### `eui-chips`

Source: `src/components/chips/chips.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "displayField" }) displayField?: string;
@Prop() placeholder: string = '';
@Prop() data: any[] = [];
@Prop() suggestions: any[] = [];
@Event() itemSelected?: EventEmitter<any>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-color-picker`

Source: `src/components/color-picker/color-picker.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() mode: "compact" | "standard" | "full" = "compact";
@Event() changed!: EventEmitter<string>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-datepicker`

Source: `src/components/datepicker/datepicker.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "displayField" }) displayField?: string;
@Prop() placeholder: string = '';
@Prop() suggestions: any[] = [];
@Prop({ attribute: "defaultValue" }) defaultValue: string = '';
@Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
@Prop() date: Date = new Date();
@Event() dateChanged?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-day-view`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-day.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() year!: number;
@Prop() month!: number;
@Prop() week!: number;
@Prop() day!: number;
@Prop({ attribute: "selectedDate" }) selectedDate!: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
@Event() dayClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-decade-card`

Source: `src/components/calendars/eui-calendar-body/eui-decade-card.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop({ attribute: "startingYear" }) startingYear?: number;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop() showHeader: boolean = true;
@Event() yearClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-dialogue`

Source: `src/components/dialogue/dialogue.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() variant: 'primary' | 'danger' | 'success' | 'warning' | 'info' = 'primary';
@Prop({ attribute: 'headerMessage' }) headerMessage: string = "MESSAGE!";
```

Slots: `"body"`, `"footer"`. Explicit CustomEvent names: none found.

### `eui-dropdown`

Source: `src/components/dropdown/dropdown.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "displayField" }) displayField?: string;
@Prop() placeholder: string = '';
@Prop() data: any[] = [];
@Prop() suggestions: any[] = [];
@Prop({ attribute: "defaultValue" }) defaultValue: string = '';
@Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
@Prop() compact?: boolean = false;
@Event() itemSelected?: EventEmitter<any>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-empty-state`

Source: `src/components/empty-state/empty-state.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() icon?: string;
@Prop({ attribute: "primaryAction" }) primaryAction?: string;
@Prop({ attribute: "secondaryAction" }) secondaryAction?: string;
@Event() primaryClick?: EventEmitter;
@Event() secondaryClick?: EventEmitter;
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-feed`

Source: `src/components/feed/feed.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() mode: FeedMode = FeedMode.timeLine;
@Prop() data: FeedData[] = [{ Title: "placeholder", description: "A placeholder description for" }];
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-icon`

Source: `src/components/icon/icon.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() name: string = '';
@Prop() type: 'solid' | 'outline' | 'mini' | 'micro' = 'micro';
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-input`

Source: `src/components/input/input.tsx`

```ts
@Prop({ mutable: true }) value: string = '';
@Prop() validation?: Validation;
@Prop() alert: Alert = { message: "There's an error!", type: "danger" };
@Prop() mode: 'normal' | 'outline' | 'text-input' = 'normal';
@Prop() type: HTMLInputElement['type'] = 'text';
@Prop() placeholder: string = '';
@Prop() step: number = 1;
@Prop() min?: number;
@Prop() max?: number;
@Prop() compact?: boolean = false;
@Prop({ attribute: "showClear" }) showClear?: boolean = true;
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
@Event() clear?: EventEmitter<any>;
@Event() change?: EventEmitter<any>;
@Event() keyUp?: EventEmitter<any>;
@Event() keyDown?: EventEmitter<any>;
@Event() keyPress?: EventEmitter<any>;
```

Slots: `"icon-end"`. Explicit CustomEvent names: `'blur'`.

### `eui-knob`

Source: `src/components/knob/knob.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() value = 75;
@Prop() min = 0;
@Prop() max = 100;
@Prop() isPercent: boolean = false;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-month-card`

Source: `src/components/calendars/eui-calendar-body/eui-month-card.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() year!: number;
@Prop() month!: number;
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop() showHeader: boolean = true;
@Event() dayClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-month-view`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-month.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() year!: number;
@Prop() month!: number;
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
@Event() dayClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-paginator`

Source: `src/components/paginator/paginator.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "defaultCurrentPage" }) defaultCurrentPage: number = 1;
@Prop({ attribute: "totalPages" }) totalPages: number = 1;
@Prop() disabled: boolean = false;
@Event() currentPage?: EventEmitter<any>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-progressbar`

Source: `src/components/progress-bar/progress-bar.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() size: "sm" | "md" | "lg" = "md";
@Prop() value: number = 0;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-radio`

Source: `src/components/radio-group/radio.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() value!: string;
@Prop({ mutable: true }) checked = false;
@Prop() disabled = false;
@Event() selected?: EventEmitter<string>;
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-radio-group`

Source: `src/components/radio-group/radio-group.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() alignment: "horizontal" | "vertical" = "horizontal";
@Prop() stacked: boolean = false;
@Prop({ mutable: true }) selected?: string;
@Event() changed!: EventEmitter<string>;
```

Slots: `(default)`. Explicit CustomEvent names: none found.

### `eui-side-nav`

Source: `src/components/side-nav/side-nav.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() size: "full" | "compact" = "full";
@Prop() mode: "middle" | "start" = "middle";
@Prop() direction: "rtl" | "ltr" = "ltr";
```

Slots: `'top'`, `'middle'`, `'bottom'`. Explicit CustomEvent names: none found.

### `eui-slider`

Source: `src/components/slider/slider.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() size: "sm" | "md" | "lg" = "md";
@Prop() value: number = 0;
@Event() change!: EventEmitter<number>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-snackbar`

Source: `src/components/snackbar/snackbar.tsx`

```ts
@Prop({ attribute: 'styleValue' }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() dismiss: boolean = false;
@Prop() variant: 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'info';
@Prop() header?: string;
@Prop() icon?: string;
@Prop() message: string = 'Placeholder for message';
@Prop({ attribute: 'awakeTime' }) awakeTime: number = 1000;
@Prop() open: boolean = false;
@Event() dismissing!: EventEmitter<void>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-stat`

Source: `src/components/stat/stat.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() data: any;
@Prop() orientation?: "vertical" | "horizontal" = "horizontal";
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-stepper`

Source: `src/components/stepper/stepper.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() orientation: "vertical" | "horizontal" = "horizontal";
@Prop() steps: string[] = [];
@Prop() currentStep: number = 0;
@Event() stepSelect!: EventEmitter<number>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-tab`

Source: `src/components/tab/tab.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() disabled: boolean = false;
@Prop() collapse: boolean = false;
@Prop() data: TabData[] = [];
@Prop({ attribute: "selectedTab" }) selectedTab: number = 0;
@Event() itemSelected?: EventEmitter<any>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-textarea`

Source: `src/components/textarea/textarea.tsx`

```ts
@Prop({ mutable: true }) value: string = '';
@Prop() validation?: Validation;
@Prop() alert: Alert = { message: "There's an error!", type: "danger" };
@Prop() mode: 'normal' | 'outline' | 'text-textarea' = 'normal';
@Prop() type: HTMLTextAreaElement['type'] = 'text';
@Prop() placeholder: string = '';
@Prop() step: number = 1;
@Prop() min?: number;
@Prop() max?: number;
@Prop({ attribute: "showClear" }) showClear?: boolean = true;
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
@Event() clear?: EventEmitter<any>;
@Event() change?: EventEmitter<any>;
@Event() keyUp?: EventEmitter<any>;
@Event() keyDown?: EventEmitter<any>;
@Event() keyPress?: EventEmitter<any>;
```

Slots: `"icon-end"`. Explicit CustomEvent names: `'blur'`.

### `eui-toggle`

Source: `src/components/toggle/toggle.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() data: ToggleItem[] = [];
@Prop({ mutable: true }) value = 0;
@Prop() disabled = false;
@Event() valueChanged!: EventEmitter<number>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-tree`

Source: `src/components/tree/tree.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() collapse = false;
@Prop() data: TreeData[] = [];
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-week-view`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-week.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() year!: number;
@Prop() month!: number;
@Prop() week!: number;
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
@Event() dayClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-year`

Source: `src/components/calendars/eui-calendar-body/eui-calendar-year.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop() year: number | string = 2000;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
```

Slots: none found. Explicit CustomEvent names: none found.

### `eui-year-card`

Source: `src/components/calendars/eui-calendar-body/eui-year-card.tsx`

```ts
@Prop({ attribute: "styleValue" }) styleValue?: string;
@Prop() nativeAttrs?: Record<string, any>;
@Prop({ attribute: "selectedDate" }) selectedDate?: Date;
@Prop() interactive: boolean = true;
@Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
@Prop() showHeader: boolean = true;
@Event() monthClick?: EventEmitter<Date>;
```

Slots: none found. Explicit CustomEvent names: none found.
