# Runtime theme switching (EUI-4.05, v0.0.30)

EUI now provides an independent, native-ESM `@ilecy/ensemble-ui/theme` entry point for reversible CSS token overrides. It does not register elements, load CSS, access the DOM at import time, or alter the existing `createTheme()` internal merge helper. Import the library's existing stylesheet and register components as usual. The controller is framework-independent and uses the existing primitive, semantic and component hooks; no default token value or stylesheet changes are required.

## Global and scoped themes

```ts
import { createThemeController, type ThemeOverrides } from '@ilecy/ensemble-ui/theme';

const ocean = {
    '--eui-action-primary': '#0066FF',
    '--eui-action-primary-hover': '#397244',
    '--eui-track-fill': '#0D9488',
    '--eui-button-radius': '8px',
} satisfies ThemeOverrides;

const plum = {
    '--eui-action-primary': '#6750A4',
    '--eui-action-primary-hover': '#514080',
    '--eui-track-fill': '#A855F7',
    '--eui-button-radius': '12px',
} satisfies ThemeOverrides;

// Create after mounting (or on the browser after hydration).
const theme = createThemeController(document.documentElement);
theme.apply(ocean);
theme.apply(plum); // Replace the entire controller-owned override map.
theme.reset();    // Restore the previous inline declarations and CSS cascade.
theme.dispose();  // Reset and release this controller; safe to call twice.
```

A target can be any mounted HTML element, including a dashboard container, individual custom element or the document root. Use one controller per target per module instance. A second controller on the same target throws until the first is disposed. Different targets can have independent controllers, including nested scopes. Normal CSS inheritance applies; an inherited component hook still outranks a more local semantic hook because the consuming CSS explicitly checks the component hook first. Set the component hook to `initial` at a descendant scope to resume fallback behavior. The API does not impose a new selector system or override stylesheet `!important` declarations.

For a scoped theme, replace the target with an element reference, e.g. `createThemeController(panelElement)`. Call `dispose()` on framework unmount/destruction. Do not create a new controller on each render. The caller owns theme selection, storage, and application lifecycle. Importing the module is SSR safe; creating a controller requires a DOM target. No global document access, persistence, automatic listener on the controller, or injected stylesheet at module evaluation. Since v0.0.31, root controllers also support explicit color-scheme selection; see [COLOR-SCHEMES.md](COLOR-SCHEMES.md).

## Contract

| Method | Behavior |
|---|---|
| `apply(overrides: ThemeOverrides): void` | Replace all owned override values; omitted/undefined entries restore their previous values. |
| `reset(): void` | Restore owned token declarations; selected scheme remains unchanged. |
| `setScheme(mode: ThemeScheme): void` | Root controller only; choose light, dark or system. |
| `resetScheme(): void` | Root controller only; restore prior mode without changing tokens. |
| `getScheme(): ThemeScheme` | Read current document mode, or system if unset. |
| `getResolvedScheme(): ResolvedThemeScheme` | Read effective light/dark appearance. |
| `refresh(): void` | Notify open EUI overlays after manual CSS/class changes; no token writes on target. |
| `dispose(): void` | Restore owned declarations and any owned document scheme, then release target; repeated disposal is harmless. |

`ThemeOverrides` is a readonly partial record keyed by `ThemeTokenName`. The generated union contains 94 primitives, 52 semantic roles, 117 component hooks and the existing optional `--icon-color` hook (264 names as of v0.0.41). Unknown names, non-string values (except undefined), whitespace-only values and trailing `!important` are rejected before writes. Values are CSS custom-property strings; this is shape/name validation, not full CSS grammar, value-type or contrast validation. The browser remains responsible for computed CSS validity. Do not pass untrusted arbitrary CSS. New registered tokens require regenerating the name inventory. No default semantic aliases are written globally.

The controller stores each changed inline value and its priority. Explicit apply takes ownership of that token and writes a normal-priority inline value. Reset/dispose restore the prior value and priority if the declaration still equals the controller's last write. A subsequent external change to the same property is preserved (including external removal). If explicitly applying the same token again after an external edit, the latest external value becomes the new restoration baseline. Identical external writes cannot be distinguished from the controller's own last write. Other inline styles are not touched. On disposal, apply/reset/refresh throw rather than silently reusing a released controller.

## Body-mounted overlays

The shared Floating UI adapter binds token inheritance before the first measurement for all six existing popup paths: Dropdown, Autocomplete, Chips suggestions and selected-items menu, Datepicker and Color Picker. No component lifecycle API changes are needed. While open, a popup bridges registered custom-property inheritance differences between its trigger and its destination parent. Root themes normally flow through native inheritance without mirrored declarations. A missing trigger hook can mask a destination-only inherited hook using `initial`, keeping the local fallback chain intact. Explicit popup inline declarations and detectable popup-local stylesheet values are preserved. Computed-value equality cannot distinguish an explicit stylesheet declaration equal to the inherited value from pure inheritance; inline popup overrides are authoritative.

Controller apply/reset/dispose/refresh notify the owning document synchronously through an internal `eui:theme-change` event. Open overlays resynchronize and request fresh positioning. Since v0.0.31, scheme changes also notify the document, and each open overlay listens for OS color-scheme changes during its existing lifetime. The signal works across the standalone theme entry and Stencil bundles without shared module-singleton state. The positioning lifetime owns the listener and mirrored declarations, restoring them on close, re-render/reposition or disconnect. Datepicker's existing DOM restoration runs after this cleanup. No polling, continuous document-wide MutationObserver, or copy on every scroll is introduced. Application-owned stylesheet/class edits made while a popup is open require an explicit `refresh()` call (or closing/reopening). Registered tokens, computed font family and (from v0.0.43) computed direction are bridged, not arbitrary CSS properties or an entire inherited stylesheet. The popup also receives a reversible semantic `dir` attribute when none is explicitly supplied. A bounded, per-popup observer watches only `dir` attributes on the two ancestor chains and requests resynchronization and positioning. See [RTL and detached overlays](CSS-RTL.md) for direction precedence, cleanup and CSS-only refresh boundaries.

## Scope and next steps

v0.0.30 introduced token-map switching. v0.0.31 adds explicit document color schemes and centralizes the 123 dark branches; see [COLOR-SCHEMES.md](COLOR-SCHEMES.md). v0.0.33 adds pure custom palette generation and a contrast helper; see [CUSTOM-BRANDING.md](CUSTOM-BRANDING.md). v0.0.34 adds typography generation, scoped font-family ownership, popup font inheritance and Day/Week Calendar geometry updates. Other fixed-size component layouts still require manual validation. All 91 generated primitive values, 40 semantic roles, 67 component hooks and existing component declarations remain unchanged.

## Build and verification

`npm run build:theme` compiles the standalone ESM entry, declarations and module-format descriptor into `dist/theme`. The normal core build runs it after Stencil and before metadata. `npm run tokens` and asset generation synchronize `packages/core/theme/tokenNames.ts` from the generated CSS and the two canonical JSON registries. `npm run verify:package` checks the entry, importability without DOM globals and supporting files; `pack:check` checks the new files in the distribution. No new dependencies are required. The source API gate allows the new additive export; preserve the prior approved baseline until review.

Run `npm run audit:tokens`, `npm run verify:api`, `npm run typecheck`, `npm run test:tooling`, `npm run test:unit`, `npm run build`, and `npm run pack:check`. Confirm native/framework builds and manually switch theme maps with all six popup paths open, reopen/close them, reset overrides, and test nested scopes and both operating-system color schemes. Local source tests use CSSStyleDeclaration/DOM fixtures. Local Chromium tests use actual compiled standalone module, separately compiled overlay helper and representative DOM with actual SCSS source (native CSS nesting), not freshly built Stencil components.

### Typography (v0.0.34)

Compose `createTypographyTheme()` with brand and component overrides before `apply()`. A scoped `--font-all-fontFamily` override also owns the target inline `font-family` declaration while active. Detached overlays bridge the computed font family as well as registered tokens. See [Typography](TYPOGRAPHY.md) for limitations and reset rules.

EUI-5.05 expands the token registry and adds rem-preserving Button variant typography. See [CSS token adoption](CSS-TOKEN-ADOPTION.md) for the new role mappings and shared popup behavior. All previously registered names remain valid.


### EUI-5.06 geometry anchor

The five native-input popup paths position against the full visible Input field, not just its newly constrained text area. The native input remains the source of registered token and computed font inheritance. The existing positioning scope owns observation and cleanup; Color Picker still uses natural-width positioning. See `CSS-RESPONSIVE.md`.
