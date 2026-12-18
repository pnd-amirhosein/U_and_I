import { Component, OnDestroy, OnInit, ViewEncapsulation } from '@angular/core';
import { EuiButton, EuiProgressbar } from '@ilecy/ensemble-ui/angular';
import {
  createThemePlayground, defaultToken, initialState, overrideValue,
  schemeOptions, themePresets, tokenHint, tokenOptions, readBrandForm, readTypographyForm,
} from './theme-playground';

@Component({
  selector: 'app-theme-playground',
  imports: [EuiButton, EuiProgressbar],
  templateUrl: './theme-playground.component.html',
  styleUrl: './theme-playground.css',
  // The document-level scheme selector must not be rewritten by emulated encapsulation.
  encapsulation: ViewEncapsulation.None,
})
export class ThemePlaygroundComponent implements OnInit, OnDestroy {
  readonly schemes = schemeOptions;
  readonly presets = themePresets;
  readonly options = tokenOptions;
  readonly tokenHint = tokenHint;
  state = initialState;
  token: string = defaultToken;
  draft = '';
  private playground?: ReturnType<typeof createThemePlayground>;

  get entries() { return Object.entries(this.state.overrides); }

  ngOnInit(): void {
    this.playground = createThemePlayground(document.documentElement);
    this.state = this.playground.getState();
  }
  ngOnDestroy(): void { this.playground?.dispose(); }

  private update(next: typeof initialState | undefined): void {
    if (!next) return;
    this.state = next;
    if (!next.error) this.draft = overrideValue(next, this.token);
  }

  changeToken(name: string): void {
    this.token = name;
    this.draft = overrideValue(this.state, name);
  }
  selectScheme(mode: typeof schemeOptions[number]['value']): void { this.update(this.playground?.selectScheme(mode)); }
  selectPreset(name: string): void { this.update(this.playground?.selectPreset(name)); }
  applyBrand(event: Event): void {
    event.preventDefault();
    this.update(this.playground?.applyBrand(readBrandForm(event.currentTarget as HTMLFormElement)));
  }
  applyTypography(event: Event): void {
    event.preventDefault();
    this.update(this.playground?.applyTypography(readTypographyForm(event.currentTarget as HTMLFormElement)));
  }
  resetTypography(): void { this.update(this.playground?.resetTypography()); }
  applyOverride(event: Event): void {
    event.preventDefault();
    this.update(this.playground?.setOverride(this.token, this.draft));
  }
  removeOverride(name: string): void { this.update(this.playground?.remove(name)); }
  reset(): void { this.update(this.playground?.reset()); }
}
