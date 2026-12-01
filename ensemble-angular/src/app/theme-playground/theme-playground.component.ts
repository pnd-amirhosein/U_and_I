import { Component, OnDestroy, OnInit } from '@angular/core';
import { EuiButton, EuiProgressbar } from 'ensemble-ui/angular';
import {
  createThemePlayground, defaultToken, initialState, overrideValue,
  themePresets, tokenHint, tokenOptions,
} from './theme-playground';

@Component({
  selector: 'app-theme-playground',
  imports: [EuiButton, EuiProgressbar],
  templateUrl: './theme-playground.component.html',
  styleUrl: './theme-playground.css',
})
export class ThemePlaygroundComponent implements OnInit, OnDestroy {
  readonly presets = themePresets;
  readonly options = tokenOptions;
  readonly tokenHint = tokenHint;
  state = initialState;
  token: string = defaultToken;
  draft = '';
  private playground?: ReturnType<typeof createThemePlayground>;

  get entries() { return Object.entries(this.state.overrides); }

  ngOnInit(): void { this.playground = createThemePlayground(document.documentElement); }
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
  selectPreset(name: string): void { this.update(this.playground?.selectPreset(name)); }
  applyOverride(event: Event): void {
    event.preventDefault();
    this.update(this.playground?.setOverride(this.token, this.draft));
  }
  removeOverride(name: string): void { this.update(this.playground?.remove(name)); }
  reset(): void { this.update(this.playground?.reset()); }
}
