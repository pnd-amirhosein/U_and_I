# Color schemes (EUI-4.06, v0.0.31)

EUI supports document-wide light, dark and system appearance through the existing independent `@ilecy/ensemble-ui/theme` entry point. Color-scheme selection is independent of the primitive, semantic and component override maps introduced earlier in Phase 4. No default palette, registry entry, component prop, event or method has changed.

## Usage

```ts
import { createThemeController, type ThemeScheme } from '@ilecy/ensemble-ui/theme';

const theme = createThemeController(document.documentElement);
const mode: ThemeScheme = 'dark';
theme.setScheme(mode);
theme.apply({ '--eui-action-primary': '#6750A4' });
theme.setScheme('light'); // The custom action color remains applied.
theme.setScheme('system'); // Follow prefers-color-scheme, including later changes.
console.log(theme.getScheme()); // 'system'
console.log(theme.getResolvedScheme()); // 'light' or 'dark'
theme.reset(); // Restore token values only.
theme.resetScheme(); // Restore the previous document scheme only.
theme.dispose(); // Restore both and release the target.
```

Import the normal EUI stylesheet and register components as before. Importing the theme module remains safe without a DOM. Create controllers only after mounting/hydration. Retain one root controller per document target; scoped controllers can still override token values independently. `setScheme()` and `resetScheme()` reject non-root targets; `getScheme()` and `getResolvedScheme()` on scoped controllers read their owning document's mode. No automatic persistence, storage, framework provider or injected stylesheet is added. Call `dispose()` at teardown.

## Mode contract

| Mode | EUI appearance |
|---|---|
| Unset | Original OS-driven EUI styling; no new native `color-scheme` declaration. |
| `light` | Light EUI state rules, independent of OS; document `color-scheme: light`. |
| `dark` | Dark EUI state rules, independent of OS; document `color-scheme: dark`. |
| `system` | Original OS-driven EUI state rules; explicitly opt native controls into `color-scheme: light dark`. |

`getScheme()` returns `system` for an unset or unrecognized root attribute. `getResolvedScheme()` uses the owning window's `matchMedia`, defaulting to light if unavailable. `ThemeScheme` is `'light' | 'dark' | 'system'`; `ResolvedThemeScheme` is `'light' | 'dark'`. The controller validates modes before writing. Its `data-eui-scheme` document attribute is owned/restored just like inline tokens: preserve prior values (including absence), preserve a later external edit on reset/dispose, and take a new restoration baseline on explicit reapplication after an external edit. Invalid modes throw; use of a disposed controller throws except repeated `dispose()`. Direct attribute changes are not the recommended API; if an application changes the root attribute itself, call `refresh()` so the shadow host and open overlays synchronize. Normal CSS cascade applies to native `color-scheme`; application styles may still override it.

## Shared stylesheet policy

Use `@use "../../../packages/core/theme/color-scheme" as scheme;` from a component directory and `@include scheme.dark { ... }` instead of embedding a new OS-only dark query. The shared policy emits one OS-dark branch gated to a non-explicit root mode and one explicit dark branch. `:where()` ensures the gate contributes zero specificity so state precedence is retained. The mixin supports declarations nested under selectors and top-level rule groups. It is not a new token alias layer; semantic/component hooks remain unset until overridden and their primitive fallback expressions still resolve locally. All 123 prior dark branches are migrated across 29 core stylesheets. Other media queries (e.g. reduced motion) are untouched. Only document-level mode selection is provided; nested sections can still customize tokens but cannot independently select a light/dark rule set.

Checkbox is the only shadow-DOM component. Its `connectedCallback` and Stencil-managed document listener mirror an explicit mode to the internal `data-eui-checkbox-scheme` host attribute. The `scheme.shadow-dark` mixin gates its original four dark rules at the shadow host, preserving their specificity and default OS behavior. System mode removes the mirror. No public Checkbox API was added; the internal attribute is excluded from native forwarding.

## Open popups and system changes

All six detached popup paths retain their existing shared token bridge. `setScheme()` and `resetScheme()` emit the same internal document theme notification as token writes. Open popups update their computed token differences and positioning, and the Checkbox host refreshes. Each live overlay also subscribes to the OS color-scheme query for its existing positioning lifetime. This keeps media-dependent scoped application tokens synchronized even if EUI is in an explicit mode; explicit EUI appearance itself remains fixed. Listeners are removed on cleanup, including reused popup lifetimes. Native system CSS reacts without a JavaScript controller. No permanent global OS listener or polling is introduced. Application-owned class/stylesheet edits outside media changes still require `refresh()`; the earlier token bridge limitations remain.

## Showcase controls and validation

The four existing Theme Playground panels now include Light, Dark and System controls. Changing appearance preserves the active preset and applied overrides; selecting a preset does not alter appearance. Reset all restores both token values and the original scheme. The application shell and panel chrome follow the same root mode gates. Angular panel styles use `ViewEncapsulation.None` and Vue panel styles are unscoped because selectors must reach the document root; all panel rules are namespaced to `.theme-playground` (plus the Angular host display rule). No routes or dependency changes are needed.

Run `npm run audit:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. The new Sass regression compiles every migrated consumer using the already-declared `sass` dependency and compares the explicit/system dark declarations. It skips only in a source-only environment where Sass is missing; a full installation should execute it. Confirm all four showcase builds, toggle opposite-to-OS modes, verify native Checkbox and state styles, switch with each popup open, change OS preference in System, and verify reset/disposal. Local Chromium fixtures expand the actual mixin source into native CSS nesting and use the compiled runtime/overlay modules; they are not a fresh Stencil/Sass or framework build.

The v0.0.32 test-only hotfix accepts Sass serialization of identifier-valued scheme attribute selectors with or without quotes. A separate compiled-selector fixture tests this comparison even when Sass is absent. The real compiler regression remains enabled when Sass is installed.
