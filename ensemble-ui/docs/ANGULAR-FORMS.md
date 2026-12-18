# Angular forms integration (EUI-6.08)

The versioned material below records the original integration. Current consumer setup and migration checks are in [installation guidance](../installation.md). Phase 11 exercised raw and wrapper Angular Forms separately; final same-artifact acceptance remains open.

Version: 0.0.55 (offline consumer synchronization hotfix; initial implementation 0.0.53). The Angular integration is a handwritten standalone ControlValueAccessor directive packaged in a separate, partially compiled APF entrypoint. Existing `@ilecy/ensemble-ui/angular` wrappers and Stencil source remain unchanged. Angular Forms is a peer of the optional forms entrypoint, not a dependency of core Web Components, React or Vue.

## Consumer setup

Angular applications using Forms already need `@angular/forms` aligned with their installed `@angular/core`, `@angular/common` and `@angular/platform-browser`. Import `EuiValueAccessor` from `@ilecy/ensemble-ui/angular/forms` and the desired wrappers from `@ilecy/ensemble-ui/angular`. For native Web Components, register the Stencil custom elements before Angular bootstraps and use the Angular custom-element schema as appropriate. Do not mix multiple custom value accessors on the same host. The forms directive is only matched on supported tags using `formControl`, `formControlName` or `ngModel`.

```ts
import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EuiInput, EuiDropdown, EuiCheckbox } from '@ilecy/ensemble-ui/angular';
import { EuiValueAccessor, euiCheckboxRequired } from '@ilecy/ensemble-ui/angular/forms';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, EuiInput, EuiDropdown, EuiCheckbox, EuiValueAccessor],
  template: `
    <form [formGroup]="profile" (ngSubmit)="save()">
      <eui-input formControlName="username" [required]="true"
        [invalid]="profile.controls.username.touched && profile.controls.username.invalid"
        errorMessage="Enter a username" />
      <eui-dropdown formControlName="country" [data]="countries" displayField="name" />
      <eui-checkbox formControlName="consent" [required]="true" />
      <button type="submit" [disabled]="profile.invalid">Save</button>
      <button type="reset">Reset</button>
    </form>`
})
export class Profile {
  countries = [{ code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' }];
  profile = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    country: new FormControl<{ code: string; name: string } | null>(null),
    consent: new FormControl('false', { nonNullable: true, validators: [euiCheckboxRequired] }),
  });
  save() { if (this.profile.valid) console.log(this.profile.value); }
}
```

Template-driven example: import `FormsModule`, `EuiInput` and `EuiValueAccessor` and use `<eui-input name="nickname" [(ngModel)]="nickname" />`. Outside a form, use `ngModelOptions.standalone` if desired.

## Value contracts

The model receives the canonical `valueChange.detail`, not the legacy event or the serialized native FormData value. The adapter seeds controlled ownership at directive construction (before the normal initial Stencil render), writes model values silently, and accepts view requests before invoking Angular's change callback. Angular owns accepted form state; do not additionally bind `value`, `valueMode`, `defaultValue`, `defaultSelection` or `disabled` to unrelated state. Use the FormControl API to set or disable the field. For `updateOn: 'blur'` and `updateOn: 'submit'`, the displayed value is the pending view value while the Angular model is intentionally delayed; Angular's view-to-model pipeline does not call `writeValue` back. Angular reset writes the reset value without echoing user events.

| Control | Angular model domain | View fallback for null/undefined |
| --- | --- | --- |
| Input / Textarea | string | empty string |
| Dropdown / Autocomplete | selected object or scalar, null | null |
| Chips | array of selected values | empty array |
| Datepicker | Date or null | null |
| Checkbox | 'null', 'false', 'partial', 'true' | 'null' |
| Radio Group | string or null | null |
| Slider | finite normalized number 0–1 | 0 |
| Toggle | zero-based nonnegative index | 0 |
| Color Picker | valid hex string | #000000 |

Use non-nullable Angular FormControls for fields with no empty component value (Slider, Toggle, Color Picker, etc.) and initialize/reset them to valid domain values. The view fallback does not mutate an Angular model of the wrong type or a null model. Date/array writes are copied shallowly; selected object identity is retained. Input/textarea render string representations; numeric input is still a string-valued EUI control. Use a Radio Group accessor instead of a separate accessor on every Radio child. Standalone Radio retains its native behavior; no standalone Radio Angular CVA is supplied.

## Focus and validity

The directive listens only to events originating at its host, not bubbled events from nested search/hex editors. Zone entry is explicit for Angular change and touched callbacks. Host focus and visible `aria-controls`-linked detached editors are treated as one interaction boundary; focus transfers within the field should not mark it touched. Leaving the boundary calls touched after synchronous value events and focus restoration. Listener teardown and queued blur cancellation occur on destruction.

Angular validators and Angular status classes remain Angular-owned. `required` on a Checkbox additionally requires the exact `true` string state; `euiCheckboxRequired` is available for programmatic reactive validation. Angular `Validators.requiredTrue` expects boolean `true`, not EUI's string. The Angular built-in required validator applies to other supported domain values. Use standard Angular validators and bind Input/Textarea `invalid` and `errorMessage` (or accessible consumer-owned feedback for compound controls) for visible error UI. Native constraints and component-local validation are not automatically copied into Angular `errors`, and Angular errors are not automatically written back into native ElementInternals. Angular forms state and native FormData are separate contracts; disabled fieldsets can disable native interaction without changing Angular's disabled model state. Avoid combining conflicting sources of disabled state.

## Build and verification

A secondary `angular-build/forms/ng-package.json` keeps the Forms dependency outside the primary wrapper entrypoint. The existing ng-packagr command should generate `dist-angular/forms/index.d.ts` and `dist-angular/fesm2022/angular-forms.mjs`; package gates require both. The new Angular maintainer dependencies are aligned with the existing Angular core lock version. Install them before building. The lock has been accepted by an offline package-lock-only npm run, but the three new registry artifacts could not be fetched in the preparation environment; their integrity hashes must be filled/verified in an online install. No new core runtime dependencies are introduced.

The `ensemble-angular` showcase has an Angular Forms page (`/forms`) exercising all eleven supported hosts. The new source regression suite uses mocked DOM/decorator fixtures; it does not prove Angular AOT or hydrated Stencil behavior. The showcase spec uses real Angular TestBed and compiled EUI wrappers. After installing dependencies, building EUI and running `npm run sync:angular` in the library, run `npm run build -- --configuration development` in the Angular showcase and `npm test -- --watch=false --browsers=ChromeHeadless --include=src/app/forms.component.spec.ts`. Test real native input, deferred blur, ngModel, required Checkbox, reset, disabled state and detached editor focus. SSR, browser autofill, cross-browser form validation, and other frameworks' form adapters remain outside this mission.

## Local Angular consumer hotfix (v0.0.55)

Use `[required]="true"` on generated wrappers with boolean inputs; the accessor's boolean transform does not transform the wrapper's separate input. Keep strict template checking enabled. The exported `euiCheckboxRequired` helper only needs a read-only `value` property and is assignable to Angular's `ValidatorFn` without making its parameter nominally dependent on a particular `AbstractControl` installation. The directive itself still uses the real Angular Forms injection tokens.

The showcase's `file:../ensemble-ui` dependency can be installed as a symlink/junction to the source repository. This exposes the library's Angular development dependencies to the application, potentially duplicating runtime injection tokens as well as type declarations. `npm run dev:angular` builds, obtains the published file inventory using `npm pack --dry-run --offline --ignore-scripts --json`, copies those files into a regular local package directory, and reuses individually installed library runtime dependencies through directory symlinks/junctions. Angular and RxJS must resolve from the consumer, not the library. It verifies both APF entrypoints, rolls back the previous installation if activation or verification fails, clears the Angular cache, and starts the demo. This workflow does not invoke `npm install` or contact the registry during synchronization, and does not modify the consumer manifest or lockfile. Both projects must already have their dependencies installed. This is a local development snapshot, not an npm-managed installation or a substitute for testing the published tarball.

For manual builds/tests, first run `npm run build` and `npm run sync:angular` in `@ilecy/ensemble-ui`, then start/build/test in `ensemble-angular`. A subsequent normal `npm install` or `npm ci` in the showcase can restore the source link; run synchronization again before testing. Do not copy the library's `node_modules`, disable strict templates or suppress type errors. If the peer check fails, align the Angular packages in the consumer and repeat synchronization.
