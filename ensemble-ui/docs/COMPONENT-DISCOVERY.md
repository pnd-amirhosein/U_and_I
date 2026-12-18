# Component discovery

EUI 0.0.90 (Overdrive EUI-10.02) expands the existing metadata manifest to all 39 registered components. This is documentation metadata, not a component registration API or an additional runtime package.

## Consumer access

Continue using `@ilecy/ensemble-ui/metadata/manifest.json` and the type-only entry `@ilecy/ensemble-ui/metadata`. The manifest still has `schemaVersion: 1` and a `components` object keyed by tag. Every existing `sourceFile`, `props`, and `tokens` field retains its existing meaning. New generated entries carry a `discovery` object:

```json
{
  "title": "Button",
  "category": "actions",
  "description": "Triggers actions through a styled button with size, mode, variant, disabled and loading options.",
  "role": "primary",
  "keywords": ["action", "submit", "click"]
}
```

The `ComponentDiscovery` and `ComponentCategory` types describe these fields. `ManifestComponent.discovery` is optional at the type level so existing callers constructing or reading schema-1 metadata are not required to provide the new field; all newly generated entries include it. For search, combine tag, title, description and keywords, optionally filtering by category and role. No search engine or UI is introduced.

For example, in a TypeScript bundler with JSON imports enabled:

```ts
import manifest from '@ilecy/ensemble-ui/metadata/manifest.json';
import type { EnsembleUIManifest } from '@ilecy/ensemble-ui/metadata';

// JSON imports may infer string fields more broadly than the published types.
// This example assumes the generated EUI manifest, not arbitrary external JSON.
const metadata = manifest as EnsembleUIManifest;
const query = 'calendar';
const matches = Object.entries(metadata.components).filter(([tag, component]) => {
  const info = component.discovery;
  if (!info || info.role !== 'primary') return false;
  return [tag, info.title, info.description, ...info.keywords]
    .join(' ').toLowerCase().includes(query.toLowerCase());
});
```

## Categories

The categories are an editorial navigation taxonomy, not runtime semantics, a Forms-support matrix or a restriction on where a component can be used.

| Category | Primary registrations | Supporting registrations |
| --- | --- | --- |
| `actions` | Button | |
| `forms` | Autocomplete, Checkbox, Chips, Color Picker, Dropdown, Input, Radio, Radio Group, Slider, Textarea, Toggle | |
| `navigation` | Breadcrumb, Paginator, Side Nav, Stepper, Tab, Tree | |
| `date-time` | Calendar, Datepicker | Calendar Header, Calendar Navigator, Day View, Decade Card, Month Card, Month View, Week View, Year View, Year Card |
| `data-display` | Badge, Feed, Icon, Knob, Stat | |
| `layout` | Card | |
| `feedback` | Dialogue, Empty State, Progress Bar, Snackbar | |

All 30 primary entries have existing showcase occurrences. The nine supporting entries have `parentTag: "eui-calendar"`, which identifies the recommended primary entry point. They are still registered and individually exported. This is not a statement that every supporting component is a direct child of Calendar. Radio remains primary because it is also exposed as an individual control. Fonts and Table are existing showcase styling topics, not registered components, so they are not fabricated as manifest components.

## Generation and verification

The previous glob `src/components/*/*.tsx` omitted nine nested Calendar registrations and 64 properties. The generator now recursively traverses real directories and processes TSX files, including deeper directories, without following symlinks. Non-component helpers are ignored, and duplicate tags, nonliteral tags and parse errors fail extraction. The existing prop normalization and declared stylesheet/token extraction remain unchanged. The authored registry is `scripts/metadata/catalog.json`; add entries when registrations change. Catalog entries require nonblank titles/descriptions, a known category and role, unique lowercase keywords and valid supporting parent links. Extra or missing tags fail generation.

Run from `@ilecy/ensemble-ui`:

```sh
npm run metadata
npm run verify:metadata
npm run --silent audit:metadata > metadata-audit-090.json
```

`verify:metadata` compares the generated manifest against an independent source declaration inventory and the authored catalog. It checks tag parity, discovery values, source paths, property names, initializer expressions and optionality, presence of token arrays, and the published type file. `verify:package` also invokes it. This is not a semantic type checker, token cascade verifier, or proof of compiled artifact freshness. The advisory audit reports category counts and discovery parity separately from source JSDoc. The 39 catalog descriptions are not source JSDoc descriptions, and Stencil's docs JSON/README ownership and member-description gaps remain separate missions.

The build generates the metadata; generated distribution files are not included in the source patch. No change to component implementations, styling, public entry points, dependency versions or performance budgets. The existing fast-glob development dependency remains in the lockfile; this traversal no longer needs it.
