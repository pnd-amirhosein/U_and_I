# Native Web Component contracts (EUI-9.02)

Version 0.0.81. This mission retains the approved component runtime and adds a separate compiled-browser contract diagnostic. Native behavior is shared by the framework wrappers; generated name parity alone cannot demonstrate that behavior.

## Accepted static baseline and outstanding artifact check

The supplied local 0.0.80 audit reports 39 components, 336 properties, 49 decorated events and 24 methods. All 39 Angular, React and Vue wrappers and both Components declaration inventories have no reported discrepancies. The previous archived omissions of `name`, `form` and `required` on nine compound controls are not present in the new inventory. A compact record is retained at `scripts/framework/baselines/local-v0.0.80-summary.json`.

The report also lists eight missing export conditions (six distinct files): Angular wrapper JavaScript and declarations, Angular Forms JavaScript and declarations, and Vue JavaScript and declarations. The eight conditions include duplicated Angular `default` and `import` targets. The audit uses the same package target collector as `verify:package`; this is not explained by wrapper-name parity. The report does not establish when the files were removed or whether a full build was run. Run a complete `npm run build`, then `npm run pack:check` and repeat `npm run audit:frameworks`. `build:core` alone does not compile all three wrapper targets. Do not change public exports or add placeholder files to make the check pass. If missing outputs persist, investigate the specific wrapper build stage before proceeding to dependent consumer verification.

## Registration ownership

Use one registration strategy per document. For native lazy loading:

```js
import { defineCustomElements } from '@ilecy/ensemble-ui/loader';
import '@ilecy/ensemble-ui/styles.css';
await defineCustomElements(window);
await customElements.whenDefined('eui-input');
```

For individually registered custom elements (a bundler may handle the CSS import):

```js
import { defineCustomElement } from '@ilecy/ensemble-ui/components/eui-input.js';
import '@ilecy/ensemble-ui/styles.css';
defineCustomElement();
await customElements.whenDefined('eui-input');
```

The package provides per-component entrypoints, including the extensionless alias. `@ilecy/ensemble-ui/components` is a types-only export, not a registration module. Generated wrappers use individual registration functions; do not assume mixing the loader and generated wrapper registration in one document is equivalent. That is a separate Angular integration investigation. Lazy elements expose `componentOnReady()`; individual elements need not. Wait for actual rendered controls when DOM access is necessary. A defined custom element is not necessarily rendered, and a hydrated marker alone is not proof of successful rendering.

## Properties, events, methods and native forms

Assign arrays, objects, Dates and functions via JavaScript properties, not string attributes. Assign initial ownership before mounting, and initialize after registration. For example:

```js
const choice = document.createElement('eui-dropdown');
choice.data = [{ code: 'DE', name: 'Germany' }];
choice.displayField = 'name';
choice.value = choice.data[0]; // controlled selection, including null to clear
choice.addEventListener('valueChange', event => { choice.value = event.detail; });
document.body.append(choice);
```

For Input and Textarea use `valueMode = 'controlled'` and `value` for parent ownership, or `defaultValue` for an uncontrolled initial value. Compound selection controls use the established initial `value` presence and default contracts (see `NATIVE-FORMS.md` and `API-CONVENTIONS.md`); do not assume every control exposes `valueMode`. Set primitive booleans as properties or add/remove boolean attributes. Use `styleValue` for internal style customization; the known native host-style hydration defect remains open for isolated investigation, not resolved in this mission.

Listen for exact case-sensitive DOM event names, including `valueChange`; read the domain payload from `event.detail`. Core valueChange events bubble and are composed, not cancelable. Controlled requests require a parent value update; `preventDefault()` is not the ownership protocol. External writes and resets do not synthesize user valueChange events. Call documented asynchronous methods on connected, rendered elements. Method availability varies by component. Use native FormData for serialization, not as the source of truth for object/Date domain values. See `NATIVE-FORMS.md` for serialization, reset and fieldset rules.

## Compiled diagnostic

After `npm run build` and `npm run pack:check`:

```powershell
npm run --silent test:browser:native > native-contracts-081.json
```

Two fresh Chromium pages independently check all source tag registrations, then five contract groups (registration, primitive/slot behavior, controlled text and methods, complex properties/native forms, popup lifecycle and reset/fieldset). The individual path loads per-tag generated modules and calls each registration twice to check identity. Both paths use actual rendered DOM readiness. A named stage and browser errors are recorded if a contract fails. JSON is emitted on stdout for completed scenarios; progress/errors go to stderr. Missing files or browser startup failures fail before scenario reports. The command exits nonzero when a scenario fails. It is separate from the mandatory accessibility smoke and build pipeline; no test has been weakened.

The form fixture mirrors the approved native accessibility smoke: object selection, repeated Chips entries, local civil date, radio ownership, slider/toggle and external color field. The controlled text test captures `FormData` during dispatch to distinguish requests from accepted values. The test verifies slot text, boolean attributes, property assignment, callback-bearing validation, function and Date preservation, method calls, object event identity, reset and fieldset behavior. It registers every source tag but does not mount every tag or exercise every public method; no claim of exhaustive coverage. Mixed registration, pre-upgrade property assignment, SSR, browser variants and framework consumption are outside this diagnostic. The five tooling tests check the registration harness itself with injected modules and registries; they do not prove Stencil runtime behavior.

## Verification boundaries

No component, CSS, generator, exports, dependency, framework consumer or existing browser test changes. Full fresh Stencil compilation and the new compiled diagnostic require the local installed dependencies. Keep source-level regression and architecture checks separate from actual generated behavior. If a compiled scenario fails, retain the stage and browser errors and isolate the cause before altering the runtime.
