# Angular consumer compatibility (EUI-9.04, v0.0.83)

## Evidence and scope

The user confirmed the corrected v0.0.82 Angular wrapper test passed all three cases after synchronization and explicit root detachment. Earlier output showed all five shared peers resolving, actual Angular/Karma compilation, and two of three wrapper cases passing before the fixture teardown correction. The approved fix is included in this release's baseline (no core cleanup change). The v0.0.81 native browser report separately passed both registration modes, all 39 registrations and all five representative contract groups per mode. Neither report certifies every Angular version, an independent npm installation, or SSR.

The library already has a separate APF `@ilecy/ensemble-ui/angular/forms` entrypoint and an eleven-control `EuiValueAccessor`. The implementation is retained. The source tests verify normalization, controlled ownership, canonical event filtering, blur and portal focus ownership, disabled state, and disposal. Before this mission, the real Forms browser spec covered only Input and Checkbox directly. The new matrix uses the actual `FormsComponent` showcase to extend that coverage without duplicating production adapters or weakening strict templates.

## Consumer preflight

`npm run test:angular:wrappers` and `npm run test:angular:forms` share the existing runner. It requires a complete current distribution and generated Angular contract parity, verifies the installed package version, verifies five physical peer resolutions for both Angular entrypoints, verifies installed exports, then compares every path in the current offline npm pack dry-run inventory byte-for-byte against the installed snapshot. This catches same-version stale builds, missing assets and modified installed files before the CLI starts. It does not install dependencies, change the package, or run prepack. A mismatch directs the developer to `npm run sync:angular`.

The snapshot remains the development mechanism introduced in v0.0.55: published files are copied, and individual non-peer runtime packages are reused. The comparison covers expected published files, not unrelated extra files or runtime dependency contents. It does not establish source-to-build freshness or independent npm resolver behavior. The peer check uses Node resolution and real paths; it is not a proof of bundler deduplication in every configuration. A clean tarball installation and supported version matrix remain for EUI-9.08/9.09 and Phase 11.

## Browser contracts

The Forms command selects `forms.component.spec.ts` (two existing cases, now with bounded DOM waits and explicit root cleanup) and `forms-consumer-contracts.spec.ts` (five new cases). The latter mounts the actual FormsComponent page with Angular TestBed and real generated wrappers. The cases cover:

| Control | Programmatic model write, disable/enable/reset | Canonical request | Native interaction |
| --- | --- | --- | --- |
| Input | yes | real input / deferred blur | existing spec |
| Textarea | yes | host-origin synthetic event | native input event |
| Dropdown | yes | host-origin synthetic event | prior v0.0.82 wrapper spec |
| Autocomplete | yes | host-origin synthetic event | not in new matrix |
| Chips | yes | host-origin synthetic event | not in new matrix |
| Datepicker | yes | host-origin synthetic event | not in new matrix |
| Checkbox | yes | host-origin synthetic event | keyboard |
| Radio Group | yes | host-origin synthetic event | not in new matrix |
| Slider | yes | host-origin synthetic event | keyboard |
| Toggle | yes | host-origin synthetic event | click |
| Color Picker | yes | host-origin synthetic event | not in new matrix |

Tests inspect real rendered controls, object identity, shallow array and Date copies, silent model writes, exact canonical event counts, dirty/pristine/touched state, nested event rejection, and disabled request suppression. Domain values remain distinct from native FormData. Synthetic canonical events deliberately test the Angular adapter boundary, not the native algorithm that produces the event. Prior native tests cover representative FormData and native fieldset behavior. Existing spec covers actual input and `updateOn: blur`, template-driven ngModel, and checkbox required validation. The new named ngModel case checks registration with NgForm, touch, disable/enable and resetForm. This is not exhaustive interaction coverage, ngModel coverage for all eleven fields, updateOn submit, zoneless change detection, or physical assistive technology coverage.

## Local acceptance

From `@ilecy/ensemble-ui` after applying the patch:

```powershell
npm run typecheck
npm run build
npm run pack:check
npm run test:browser:a11y
npm run sync:angular
npm run test:angular:wrappers
npm run test:angular:forms
```

Expect three wrapper and seven Forms Jasmine cases. The new Forms cases are separate from the mandatory source regression totals. Do not run a partial framework dev build between the full build, synchronization, and consumer tests. To verify the showcase AOT development build, run `npm run build -- --configuration development` in `ensemble-angular`. This avoids conflating existing production bundle budget configuration with compatibility. No new dependencies are needed in an already installed workspace. Do not update baseline-browser-mapping merely to suppress its warning.

Full Stencil/Angular compilation and Karma execution require the installed project toolchain; source-level regression and fixture transpilation are the available preparation-environment evidence. If a browser case fails, send the exact failure, not a rewritten component. Actual clean package installation, direct emitter subscriptions, mixed registration and SSR remain separate outstanding checks.
