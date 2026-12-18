import { JsonPipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EuiAutoComplete, EuiCheckbox, EuiChips, EuiColorPicker, EuiDatepicker, EuiDropdown,
  EuiInput, EuiRadio, EuiRadioGroup, EuiSlider, EuiTextarea, EuiToggle,
} from '@ilecy/ensemble-ui/angular';
import { EuiValueAccessor, euiCheckboxRequired } from '@ilecy/ensemble-ui/angular/forms';

type Country = { code: string; name: string };

@Component({
  selector: 'app-forms',
  standalone: true,
  imports: [JsonPipe, FormsModule, ReactiveFormsModule, EuiValueAccessor,
    EuiAutoComplete, EuiCheckbox, EuiChips, EuiColorPicker, EuiDatepicker, EuiDropdown,
    EuiInput, EuiRadio, EuiRadioGroup, EuiSlider, EuiTextarea, EuiToggle],
  template: `
    <section class="forms-demo">
      <h2>Angular forms</h2>
      <p>Reactive forms, domain values, validation, disabled state and reset.</p>
      <form [formGroup]="profile" (ngSubmit)="submit()">
        <label for="forms-name">Name (required, update on blur)</label>
        <eui-input id="forms-name" formControlName="name" [required]="true"
          [invalid]="profile.controls.name.invalid && profile.controls.name.touched"
          errorMessage="Enter your name." />
        <label for="forms-about">About</label>
        <eui-textarea id="forms-about" formControlName="about" />
        <label for="forms-country">Country (object)</label>
        <eui-dropdown id="forms-country" formControlName="country" [data]="countries" displayField="name" [required]="true" />
        <label for="forms-city">City</label>
        <eui-auto-complete id="forms-city" formControlName="city" [fetchSuggestions]="fetchCities" />
        <label for="forms-tags">Tags (array)</label>
        <eui-chips id="forms-tags" formControlName="tags" [data]="technologies" />
        <label for="forms-date">Date</label>
        <eui-datepicker id="forms-date" formControlName="date" />
        <label for="forms-consent">Consent (fully checked required)</label>
        <eui-checkbox id="forms-consent" formControlName="consent" [required]="true" />
        @if (profile.controls.consent.touched && profile.controls.consent.invalid) {
          <small role="status">Choose the fully checked state.</small>
        }
        <eui-radio-group formControlName="plan" [nativeAttrs]="{'aria-label':'Plan'}">
          <eui-radio value="basic">Basic</eui-radio>
          <eui-radio value="pro">Pro</eui-radio>
        </eui-radio-group>
        <eui-slider formControlName="level" [nativeAttrs]="{'aria-label':'Level'}" />
        <eui-toggle formControlName="view" [data]="views" [nativeAttrs]="{'aria-label':'View'}" />
        <eui-color-picker formControlName="accent" mode="standard" />
        <div class="actions">
          <button type="submit" [disabled]="profile.invalid || profile.disabled">Submit</button>
          <button type="reset">Reset</button>
          <button type="button" (click)="toggleDisabled()">{{ profile.disabled ? 'Enable' : 'Disable' }} form</button>
          <button type="button" (click)="profile.controls.country.setValue(countries[1])">Set country programmatically</button>
        </div>
      </form>
      <p>Status: {{ profile.status }} · touched: {{ profile.touched }} · dirty: {{ profile.dirty }}</p>
      <h3>Angular model</h3>
      <pre>{{ profile.value | json }}</pre>
      <h3>Last submitted value</h3>
      <pre>{{ submitted | json }}</pre>
      <h3>Template-driven form</h3>
      <form #templateForm="ngForm">
        <label for="forms-nickname">Nickname</label>
        <eui-input id="forms-nickname" name="nickname" [(ngModel)]="nickname" [required]="true" />
        <button type="reset">Reset</button>
      </form>
      <p>{{ nickname }} · {{ templateForm.status }}</p>
    </section>
  `,
  styles: [`.forms-demo{max-width:48rem;margin:auto;padding:1.5rem;display:grid;gap:1rem}
    form{display:grid;gap:.75rem;min-width:0} .actions{display:flex;flex-wrap:wrap;gap:.75rem}
    pre{white-space:pre-wrap;overflow-wrap:anywhere} label{font-weight:500}`],
})
export class FormsComponent {
  readonly countries: Country[] = [{ code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' }];
  readonly technologies = ['TypeScript', 'Stencil', 'Angular'];
  readonly views = [{ text: 'List' }, { text: 'Grid' }];
  readonly fetchCities = async (query: string) => ['Berlin', 'Paris', 'Kassel'].filter(city => city.toLowerCase().includes(query.toLowerCase()));
  readonly profile = new FormGroup({
    name: new FormControl('Alex', { nonNullable: true, validators: [Validators.required], updateOn: 'blur' }),
    about: new FormControl('', { nonNullable: true }),
    country: new FormControl<Country | null>(this.countries[0], Validators.required),
    city: new FormControl<string | null>(null),
    tags: new FormControl<string[]>(['TypeScript'], { nonNullable: true }),
    date: new FormControl<Date | null>(null),
    consent: new FormControl('partial', { nonNullable: true, validators: [euiCheckboxRequired] }),
    plan: new FormControl<string | null>('basic'),
    level: new FormControl(.5, { nonNullable: true }),
    view: new FormControl(0, { nonNullable: true }),
    accent: new FormControl('#3973E6', { nonNullable: true }),
  });
  nickname: string | null = 'Alex';
  submitted: unknown = null;
  toggleDisabled() { this.profile.disabled ? this.profile.enable() : this.profile.disable(); }
  submit() { if (this.profile.valid) this.submitted = this.profile.value; }
}
