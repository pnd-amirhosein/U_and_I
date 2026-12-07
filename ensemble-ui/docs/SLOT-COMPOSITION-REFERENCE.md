# Ensemble UI slot and composition reference

EUI-10.05 · v0.0.93

This guide describes existing component composition, not new runtime behavior. The manifest's `slots` array describes literal JSX outlets in the component source. A default outlet has the empty string as its name; an empty array means no literal slot is declared. This does not certify every possible child structure, and a slot is not a generic template override. Use the existing component properties for data-driven rendering.

## Slot inventory

| Component | Slot | Intended content |
| --- | --- | --- |
| `eui-badge` | (default) | Badge text, count or decorative icon; match content to the selected type. |
| `eui-button` | (default) | Button label and decorative icon content inside the native button; do not nest interactive controls. |
| `eui-card` | (default) | Card body following the component-owned image; use a .content wrapper for the provided layout and typography. |
| `eui-checkbox` | (default) | Visible checkbox label inside the native label; avoid nested interactive controls. |
| `eui-dialogue` | `body` | Main message or application-owned content below the heading. |
| `eui-dialogue` | `footer` | Application-owned actions or supporting content below the body. |
| `eui-empty-state` | (default) | Empty-state message between the component-owned icon and action buttons. |
| `eui-input` | `icon-end` | Trailing adornment in the editor icon area; consumer-supplied actions require their own accessible name, keyboard behavior and disabled-state handling. |
| `eui-radio` | (default) | Visible radio label inside the native label; avoid nested interactive controls. |
| `eui-radio-group` | (default) | Radio options using eui-radio children with distinct values; the nearest group owns selection. |
| `eui-side-nav` | `bottom` | Bottom navigation region; use the documented item and text classes for the rail layout. |
| `eui-side-nav` | `middle` | Middle navigation region; use the documented item and text classes for the rail layout. |
| `eui-side-nav` | `top` | Top navigation region; use the documented item and text classes for the rail layout. |
| `eui-textarea` | `icon-end` | Trailing adornment in the editor icon area; consumer-supplied actions require their own accessible name, keyboard behavior and disabled-state handling. |

There are 14 distinct outlets across 11 components: seven default and seven named. The other 28 registered components have no declared slot.

## Native markup conventions

Place default content directly inside the custom-element host without a `slot` attribute. For a named outlet, put `slot="name"` on the content element that is a direct child of the host. A wrapper is useful when sending several elements to one named region. Do not assign the name to an arbitrary descendant and assume it will be projected. In JSX, use the actual DOM `slot` attribute on the child; Vue's own named template slots are not automatically equivalent to a custom-element outlet. Framework-specific examples and compiled template checks are a later mission.

Register the relevant elements and load the library styles using the established installation workflow before trying the examples. The snippets show markup/ownership, not standalone applications. No new elements, names, selectors or APIs are introduced here.

### Labels and decorative content

```html
<eui-button variant="primary">
  <eui-icon name="check-circle" type="solid" aria-hidden="true"></eui-icon>
  Save
</eui-button>
<eui-badge type="number">3</eui-badge>
<eui-checkbox>Receive updates</eui-checkbox>
```

Button projects into a native button. Checkbox and Radio project into a native label. Do not nest links, buttons, inputs or other interactive widgets in these labels. Keep accessible text, or supply an accessible name for icon-only buttons. A Badge is a display indicator, not an interactive control. The `type` property chooses its styling, not its text/count content.

### Radio options

```html
<eui-radio-group orientation="vertical" aria-label="Preferred pet">
  <eui-radio value="dog">Dog</eui-radio>
  <eui-radio value="cat">Cat</eui-radio>
</eui-radio-group>
```

Use distinct string option values. The group synchronizes descendant `eui-radio` controls whose nearest `eui-radio-group` is that host. Do not nest groups as a way to create one selection set. Direct children are the recommended layout because extra wrappers may change layout. The group owns selection and forwards its canonical `valueChange`; individual Radio `selected` events are not the group model contract. Use group-level `value`/`valueMode` or initial `defaultValue` as described in the property reference.

### Card content

```html
<eui-card img="/assets/portrait.png" mode="classic" orientation="vertical">
  <span class="content">
    <span class="quote">Build useful things.</span>
    <span class="person">Project team</span>
    <span class="title">Engineering</span>
  </span>
</eui-card>
```

The component creates its own `.image` element from `img`. Its default slot follows that image. `.content`, `.quote`, `.person` and `.title` are existing styling hooks used by the showcase and Card stylesheet, not named slots. Arbitrary child markup may project but will not automatically receive those styles. The background image is not an accessible text alternative; provide equivalent text for meaningful imagery.

### Dialogue regions

```html
<eui-dialogue variant="warning">
  <div slot="body">Changes have not been saved.</div>
  <div slot="footer">
    <eui-button variant="primary">Save</eui-button>
    <eui-button mode="text-button">Cancel</eui-button>
  </div>
</eui-dialogue>
```

Set `headerMessage` to the desired heading through the component property or wrapper binding. Dialogue owns the visual heading, body and footer regions. It is an inline message panel, not a modal lifecycle manager. The application owns the action handlers and any modal semantics, opening/closing, focus trapping or dismissal if embedded inside a modal. No default slot or header slot is declared.

### Side Nav regions

```html
<eui-side-nav aria-label="Main navigation" direction="ltr">
  <div slot="top">
    <a class="item" href="/home" aria-label="Home">
      <eui-icon name="check-circle" type="solid" aria-hidden="true"></eui-icon>
      <span class="text">Home</span>
    </a>
  </div>
  <div slot="middle">
    <a class="item" href="/projects" aria-label="Projects">
      <eui-icon name="check-circle" type="solid" aria-hidden="true"></eui-icon>
      <span class="text">Projects</span>
    </a>
  </div>
  <div slot="bottom">
    <a class="item" href="/settings" aria-label="Settings">
      <eui-icon name="check-circle" type="solid" aria-hidden="true"></eui-icon>
      <span class="text">Settings</span>
    </a>
  </div>
</eui-side-nav>
```

The three named regions own layout; the application owns destinations, current-page state and activation. Existing `.item` and `.text` classes and an `eui-icon` inside each item participate in the rail measurement, hover/focus expansion and label styling. Use semantic links/buttons rather than a click-only div. Supply accessible names that remain meaningful when labels are visually collapsed. No default outlet is declared. The example uses native links; application styles may adjust link decoration without replacing the rail layout contract.

### Text field adornments

```html
<eui-input aria-label="Search">
  <eui-icon slot="icon-end" name="check-circle" type="solid" aria-hidden="true"></eui-icon>
</eui-input>
<eui-textarea aria-label="Notes">
  <eui-icon slot="icon-end" name="check-circle" type="solid" aria-hidden="true"></eui-icon>
</eui-textarea>
```

The named outlet appears in the editor icon area alongside built-in indicators and controls; it does not replace the input, textarea, loading indicator or password toggle. A consumer-provided interactive adornment is not automatically covered by the field's disabled/readonly checks, keyboard handling or accessible naming. Prefer a separate accessible action or explicitly implement those responsibilities. Dropdown, Chips and Datepicker compose internal Input adornments themselves; their own public hosts do not declare an `icon-end` outlet.

### Empty State

```html
<eui-empty-state icon="x-mark">
  <span>No results yet.</span>
</eui-empty-state>
```

The slot supplies the message. Use `primaryAction` and `secondaryAction` properties to request built-in actions and subscribe to `primaryClick` / `secondaryClick`. Those buttons are rendered by the component, not named action slots.

## Data and component-owned composition

| Pattern | Existing contract |
| --- | --- |
| Breadcrumb, Tab, Toggle, Tree, Feed | Assign `data` using the relevant structured data type. They do not consume a child-template slot. |
| Stepper | Assign `steps` as a string array; application owns each step's content. |
| Dropdown, Chips | Supply `data` and the relevant value ownership properties. Option rendering is component-owned. |
| Autocomplete | Supply `fetchSuggestions`; typed query and selection are distinct. |
| Datepicker, Color Picker | Use public value and popup methods; editor markup and detached popup lifecycle belong to EUI. |
| Calendar | Assign `calendarEvents`, `selectedDate`, `calendarViewMode`, etc. Calendar constructs its header and active view. |

For structured values use DOM properties, not stringified HTML attributes. Tab, for example, renders tab controls but has no panel-content slot; application content should be rendered separately according to its selection.

Calendar's nine supporting registrations (`eui-calendar-header`, `eui-calendar-navigator`, `eui-day-view`, `eui-week-view`, `eui-month-view`, `eui-year`, `eui-decade-card`, `eui-year-card`, `eui-month-card`) remain importable; their discovery `parentTag` describes the primary entry point, not a required literal DOM parent. Do not inject them as children of `eui-calendar` to replace its internal views. Prefer the primary Calendar unless deliberately integrating a supporting component's own properties and events.

## Metadata and verification

```ts
export interface ManifestSlot {
  name: string;
  description: string;
}
```

`ManifestComponent.slots` is optional in the public TypeScript type to accommodate older schema-1 manifests. v0.0.93 generation writes an array on all 39 components. A class-level `@slot - description` documents the default slot and `@slot name - description` documents a named one. Descriptions must match an actual literal source outlet. Duplicate and unknown annotations fail extraction; missing descriptions and stale records fail `verify:metadata`. Repeated declarations of the same outlet are counted once. Dynamic names are rejected rather than approximated. The `audit:metadata` report retains its existing `source.slots` count and adds `slotReference` and per-component `slotDocumentation`.

The source AST and the shipped manifest are checked here; Stencil-generated `dist/components.json` and generated READMEs must be regenerated by a fresh Stencil build. The advisory audit continues to report their actual availability, name differences and undocumented entries separately. It does not claim freshness or prove slot relocation, keyboard interaction, arbitrary nested markup or framework template behavior. Those remain browser/consumer QA tasks.
