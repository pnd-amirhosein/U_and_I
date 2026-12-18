# Properties, types and defaults (EUI-10.03)

All 336 public properties on 39 registrations have descriptive source JSDoc. The descriptions are maintained next to their declarations; there is no second handwritten property list. The compiled Stencil documentation and the existing schema-1 metadata generator consume the same source. Events, methods, slots and per-tag reference rendering are separate missions.

## Reading the metadata

```ts
import manifest from '@ilecy/ensemble-ui/metadata/manifest.json';
import type { ManifestProp } from '@ilecy/ensemble-ui/metadata';

const size = manifest.components['eui-button'].props.find(p => p.name === 'size');
```

A newly generated size record retains `name`, `type`, `defaultValue`, `optional` and `config`, and adds:

```json
{
  "description": "Visual size on the shared sm, md and lg scale.",
  "declaredType": "ComponentSize",
  "defaultKind": "literal",
  "deprecated": false
}
```

These fields live in `ManifestProp.documentation`, optional in the public type for older manifests. All current records include it. `type.raw` remains the pre-existing normalized source representation (including selected shared literal union expansions); `documentation.declaredType` is the actual annotation before expansion. Neither is a fully resolved TypeScript type or a validator. Use generated component declarations for compiler-checked values. `deprecated` records the source JSDoc tag; a legacy compatibility property may still exist without that tag. No property has been newly deprecated by this mission.

## Defaults are source expressions, not runtime values

| Classification | Meaning | Example |
| --- | --- | --- |
| `none` | No declaration initializer; no `defaultValue` field | Dropdown `value` |
| `literal` | Syntactically static string, number, boolean, null, array or object literal | Button `size` (`"md"`), Chips `data` (`[]`) |
| `expression` | All other initializer syntax, including enum access and explicit `undefined` | Calendar `selectedDate` (`new Date()`), `calendarViewMode` (`CalendarViewEnum.year`) |

Never evaluate initializer strings from metadata. Literal classifications are structural, not a JSON parse guarantee. An omitted initializer is not a promise that the component renders `undefined`; lifecycle initialization, fallback logic, state ownership and normalization can determine the effective value. `optional` indicates a source question mark, not whether an HTML author must set an attribute. Use actual framework declarations for required JSX/template properties. Complex values (objects, arrays, dates, callbacks) should be assigned as properties or framework bindings, not serialized into HTML attribute strings. Boolean attributes generally use presence/absence; follow the actual wrapper bindings. `config` retains the historical explicit decorator fields, not every effective Stencil option.

Examples of effective behavior:

- Button size defaults to `md`; valid shared sizes are `sm`, `md`, `lg`.
- Calendar's `new Date()` is evaluated per instance, not during metadata generation. Week and month indices are zero-based. The day-view fallback day index is zero-based as well.
- Paginator bounds its page count and page index to at least one. Its `defaultCurrentPage` is a compatibility seed/fallback, not the canonical current-page property.
- Progressbar and Slider use ratios 0–1. Knob uses its own numeric min/max range; `isPercent` adds percent presentation rather than converting the range to a ratio for the displayed number.
- Color Picker begins with a confirmed `#000000` when no valid initial color is supplied. Accepted colors are normalized uppercase six-digit hex; invalid writes retain the accepted color.
- Snackbar's `awakeTime` is milliseconds. Nonpositive/nonfinite values disable automatic dismissal; positive delays are capped by the timer implementation. The application owns `open`.

## Shared type shapes

The authoritative shared definitions live in `packages/core/utils/helpers/types.ts` and `enums.ts`; use the types exposed by the generated component declarations. The following summaries explain the shapes without introducing new exported aliases or narrowing existing public types.

| Type | Meaning |
| --- | --- |
| `ComponentSize` | `'sm'`, `'md'`, `'lg'` |
| `Orientation` | `'horizontal'`, `'vertical'` |
| `CheckboxValue` | `'null'`, `'false'`, `'partial'`, `'true'` (strings, not JS null/booleans) |
| `ValueMode` | `'controlled'`, `'uncontrolled'` |
| `ValidationDisplay` | `'immediate'`, `'blur'` |
| `HolidayEventType` | `'none'`, `'international'`, `'persian'`, `'both'` |
| `CalendarViewEnum` | `year`, `month`, `week`, `day` (string enum members) |
| `FeedMode` | `timeLine`, `events`, `comment`, `career` (string enum members, case-sensitive) |
| `Alert` | `{ message: string; type: 'danger' or 'success' }` |
| `Validation` | Optional `required`, `minLength`, `maxLength`, `pattern: RegExp`, `custom: (value: string) => boolean or string` (synchronous) |
| `CalendarEventType` | `startDate: Date`, `dueDate: Date`, `title: string`; local-day membership: positive-duration events overlap the day interval; zero-duration events belong to their local day |
| `BreadcrumbData` | `id: number`, `title: string`, optional `icon` and `action` callback |
| `TabData` | Optional `title`, `icon`, `badgeCounter`; older `Title` and `Icon` remain compatible |
| `TreeData` | `Title: string`, optional `id`, `Action` callback, recursive `Children`; IDs support expansion |
| `FeedData` | `Title`, `description`; optional `icon`, `iconColor`, `avatar`, `date`, `dueDate`, `jobType`, `careerData` |
| `CareerData` | `Title`, `start`, `end`; dates may be Date or string |
| `ToggleItem` | `text: string`, optional `icon` and `disabled` |

`unknown` selection values intentionally permit application-owned records or scalar items. `displayField` selects a nested display path, not a key that replaces the selected object. Use immutable replacement arrays/objects/Dates for accepted updates. `nativeAttrs` and `styleValue` are existing escape hatches, not permission to override component-owned semantics. See [API conventions](API-CONVENTIONS.md) and [native forms](NATIVE-FORMS.md).

## Value ownership and initial values

| Controls | Controlled ownership | Uncontrolled seed / fallback |
| --- | --- | --- |
| Input, Textarea, Checkbox, Radio Group, Slider, Toggle, Paginator, Tab | Explicit `valueMode='controlled'` | Existing mutable behavior by default; `defaultValue` initializes self-managed state |
| Stepper | Explicit `valueMode='controlled'`, or externally supplied `value` in legacy mode | `valueMode='uncontrolled'`, or initial `defaultValue` without `value`; legacy `currentStep` retained |
| Dropdown, Datepicker | Initial `value !== undefined` (null is a valid empty selection) | `defaultSelection` initializes managed selection; legacy string `defaultValue` retained |
| Autocomplete, Chips, Color Picker | Initial `value !== undefined` | `defaultValue` |

Ownership is established on initialization; do not switch ownership by later assigning undefined. Stepper's legacy behavior is distinct from explicit controlled mode. In controlled mode the application handles `valueChange` and writes the accepted value back. External writes are silent; a default is not a live reset. In uncontrolled compound selection controls, `value` need not reflect internal state. Do not bind query text as if it were the selected domain value. Datepicker `date` provides legacy navigation and selection context (including later valid date writes outside managed selection mode); its old string `defaultValue` does not seed the managed Date selection. Radio Group `orientation` takes precedence over `alignment`; canonical `value` takes precedence over `selected`. Paginator uses one-based pages; Tab, Toggle and Stepper use zero-based indices (Stepper permits the completed-step sentinel). See [ownership migration](API-MIGRATION-0.0.20.md), [native forms](NATIVE-FORMS.md), [React Forms](REACT-FORMS.md) and [Vue Forms](VUE-FORMS.md) for details.

## Verification

Run `npm run metadata`, `npm run verify:metadata`, and `npm run --silent audit:metadata`. The expected source documentation count is 336/336. The `propertyReference` report includes `defaults`, `missingDescriptions`, `differences` and `passed`. Missing generated documentation fails package verification; source completeness alone does not certify fresh Stencil output. The report retains `freshnessVerified: false`. A fresh full build is required to regenerate Stencil docs and wrappers. The existing events and slots gaps are intentionally not part of this gate. No runtime changes, generated artifacts, dependency changes or new exports are shipped by this mission.
