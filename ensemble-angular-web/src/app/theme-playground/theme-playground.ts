import { createTypographyTheme, type TypographyOptions, createBrandTheme, getColorContrast, createThemeController, type BrandOptions, type ThemeOverrides, type ThemeTokenName, type ThemeScheme } from '@ilecy/ensemble-ui/theme';

export const schemeOptions = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const satisfies ReadonlyArray<{ value: ThemeScheme; label: string }>;

// Showcase-only presets. These are examples, not library defaults.
export const themePresets = [
  { name: 'Ensemble', overrides: {} },
  { name: 'Amethyst', overrides: {
    '--color-primary-300': '#6750A4', '--eui-action-primary-hover': '#514080',
    '--eui-track-fill': '#A855F7', '--eui-button-radius': '16px',
  } },
  { name: 'Ocean', overrides: {
    '--color-primary-300': '#0891B2', '--eui-action-primary-hover': '#155E75',
    '--eui-track-fill': '#0D9488', '--eui-button-radius': '4px',
  } },
  { name: 'Ember', overrides: {
    '--color-primary-300': '#C2410C', '--eui-action-primary-hover': '#9A3412',
    '--eui-track-fill': '#F59E0B', '--eui-button-radius': '24px',
  } },
] satisfies ReadonlyArray<{ name: string; overrides: ThemeOverrides }>;

// A small, typed selection of tokens that demonstrate each layer of the cascade.
export const tokenOptions = [
  { name: '--font-all-fontFamily', layer: 'Typography', property: 'font-family', example: 'system-ui, sans-serif' },
  { name: '--font-h1-fontSize', layer: 'Typography', property: 'font-size', example: '48px' },
  { name: '--font-h1-fontWeight', layer: 'Typography', property: 'font-weight', example: '700' },
  { name: '--font-h2-fontSize', layer: 'Typography', property: 'font-size', example: '36px' },
  { name: '--font-h2-fontWeight', layer: 'Typography', property: 'font-weight', example: '600' },
  { name: '--font-h3-fontSize', layer: 'Typography', property: 'font-size', example: '24px' },
  { name: '--font-h3-fontWeight', layer: 'Typography', property: 'font-weight', example: '600' },
  { name: '--font-h4-fontSize', layer: 'Typography', property: 'font-size', example: '20px' },
  { name: '--font-h4-fontWeight', layer: 'Typography', property: 'font-weight', example: '600' },
  { name: '--font-h5-fontSize', layer: 'Typography', property: 'font-size', example: '16px' },
  { name: '--font-h5-fontWeight', layer: 'Typography', property: 'font-weight', example: '500' },
  { name: '--font-h6-fontSize', layer: 'Typography', property: 'font-size', example: '14px' },
  { name: '--font-h6-fontWeight', layer: 'Typography', property: 'font-weight', example: '500' },
  { name: '--font-paragraph-fontSize', layer: 'Typography', property: 'font-size', example: '14px' },
  { name: '--font-paragraph-fontWeight', layer: 'Typography', property: 'font-weight', example: '400' },
  { name: '--font-form-fontSize', layer: 'Typography', property: 'font-size', example: '16px' },
  { name: '--font-form-fontWeight', layer: 'Typography', property: 'font-weight', example: '400' },
  { name: '--font-caption-fontSize', layer: 'Typography', property: 'font-size', example: '12px' },
  { name: '--font-caption-fontWeight', layer: 'Typography', property: 'font-weight', example: '400' },
  { name: '--font-button-fontSize', layer: 'Typography', property: 'font-size', example: '14px' },
  { name: '--font-button-fontWeight', layer: 'Typography', property: 'font-weight', example: '600' },
  { name: '--font-buttonSm-fontSize', layer: 'Typography', property: 'font-size', example: '0.6rem' },
  { name: '--font-buttonMd-fontSize', layer: 'Typography', property: 'font-size', example: '0.875rem' },
  { name: '--font-buttonLg-fontSize', layer: 'Typography', property: 'font-size', example: '1.1rem' },
  { name: '--font-smallButton-fontSize', layer: 'Typography', property: 'font-size', example: '12px' },
  { name: '--font-smallButton-fontWeight', layer: 'Typography', property: 'font-weight', example: '300' },
  { name: '--font-nav-fontSize', layer: 'Typography', property: 'font-size', example: '14px' },
  { name: '--font-nav-fontWeight', layer: 'Typography', property: 'font-weight', example: '500' },
  { name: '--color-primary-300', layer: 'Primitive', property: 'color', example: '#0066FF' },
  { name: '--color-secondary-300', layer: 'Primitive', property: 'color', example: '#5FBE71' },
  { name: '--color-primary-100', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-primary-200', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-primary-400', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-secondary-50', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-secondary-100', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-secondary-200', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-secondary-400', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-secondary-500', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-info-100', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-info-200', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-info-300', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-info-400', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-50', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-100', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-200', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-300', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-400', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-success-500', layer: 'Primitive', property: 'color', example: '#123456' },
  { name: '--color-neutral-50', layer: 'Primitive', property: 'color', example: '#FFFFFF' },
  { name: '--color-neutral-900', layer: 'Primitive', property: 'color', example: '#1E1E1E' },
  { name: '--radius-lg', layer: 'Primitive', property: 'border-radius', example: '8px' },
  { name: '--eui-action-primary', layer: 'Semantic', property: 'color', example: '#0066FF' },
  { name: '--eui-action-primary-hover', layer: 'Semantic', property: 'color', example: '#397244' },
  { name: '--eui-track-fill', layer: 'Semantic', property: 'color', example: '#5FBE71' },
  { name: '--eui-surface', layer: 'Semantic', property: 'color', example: '#FFFFFF' },
  { name: '--eui-text', layer: 'Semantic', property: 'color', example: '#1E1E1E' },
  { name: '--eui-button-primary-color', layer: 'Component', property: 'color', example: '#A855F7' },
  { name: '--eui-button-primary-hover', layer: 'Component', property: 'color', example: '#514080' },
  { name: '--eui-button-radius', layer: 'Component', property: 'border-radius', example: '16px' },
  { name: '--eui-slider-fill', layer: 'Component', property: 'color', example: '#0D9488' },
  { name: '--eui-progressbar-fill', layer: 'Component', property: 'color', example: '#F97316' },
  { name: '--eui-knob-fill', layer: 'Component', property: 'color', example: '#0066FF' },
  { name: '--eui-text-secondary', layer: 'Semantic', property: 'color', example: '#334155' },
  { name: '--eui-text-muted', layer: 'Semantic', property: 'color', example: '#64748B' },
  { name: '--eui-focus-border', layer: 'Semantic', property: 'color', example: '#A855F7' },
  { name: '--eui-field-invalid', layer: 'Semantic', property: 'color', example: '#DC2626' },
  { name: '--eui-field-valid', layer: 'Semantic', property: 'color', example: '#15803D' },
  { name: '--eui-selection-accent', layer: 'Semantic', property: 'color', example: '#0D9488' },
  { name: '--eui-popup-border', layer: 'Semantic', property: 'color', example: '#64748B' },
  { name: '--eui-popup-hover-background', layer: 'Semantic', property: 'color', example: '#6750A4' },
  { name: '--eui-popup-hover-text', layer: 'Semantic', property: 'color', example: '#FFFFFF' },
  { name: '--eui-surface-muted', layer: 'Semantic', property: 'color', example: '#CBD5E1' },
  { name: '--eui-surface-accent', layer: 'Semantic', property: 'color', example: '#E1DCED' },
  { name: '--eui-surface-hover-strong', layer: 'Semantic', property: 'color', example: '#CBD5E1' },
  { name: '--eui-input-border', layer: 'Component', property: 'color', example: '#0891B2' },
  { name: '--eui-input-radius', layer: 'Component', property: 'border-radius', example: '16px' },
  { name: '--eui-input-invalid-color', layer: 'Component', property: 'color', example: '#C2410C' },
  { name: '--eui-textarea-border', layer: 'Component', property: 'color', example: '#6750A4' },
  { name: '--eui-checkbox-selected-color', layer: 'Component', property: 'color', example: '#0D9488' },
  { name: '--eui-card-background', layer: 'Component', property: 'color', example: '#E1DCED' },
  { name: '--eui-chips-chip-background', layer: 'Component', property: 'color', example: '#E1DCED' },
  { name: '--eui-color-picker-popup-background', layer: 'Component', property: 'color', example: '#F1F5F9' },
  { name: '--eui-datepicker-popup-background', layer: 'Component', property: 'color', example: '#F1F5F9' },
  { name: '--eui-radio-group-selected-color', layer: 'Component', property: 'color', example: '#6750A4' },
  { name: '--eui-stepper-progress-color', layer: 'Component', property: 'color', example: '#6750A4' },
  { name: '--eui-toggle-active-color', layer: 'Component', property: 'color', example: '#6750A4' },
  { name: '--icon-color', layer: 'External hook', property: 'color', example: '#A855F7' },
] as const satisfies ReadonlyArray<{ name: ThemeTokenName; layer: string; property: string; example: string }>;

export const defaultToken = '--color-primary-300';
export const tokenHint = (name: string) => tokenOptions.find(token => token.name === name)?.example ?? '';

export interface PlaygroundState {
  readonly scheme: ThemeScheme;
  readonly preset: string;
  readonly overrides: ThemeOverrides;
  readonly message: string;
  readonly error: boolean;
}

export const initialState: PlaygroundState = {
  scheme: 'system', preset: 'Ensemble', overrides: {}, message: 'Using existing EUI defaults.', error: false,
};

export function overrideValue(state: PlaygroundState, name: string): string {
  const token = tokenOptions.find(option => option.name === name);
  return token ? state.overrides[token.name] ?? '' : '';
}

// Read native form controls identically in all four showcase adapters.
export function readBrandForm(form: HTMLFormElement): BrandOptions {
  const data = new FormData(form);
  return {
    primary: String(data.get('primary') ?? ''), secondary: String(data.get('secondary') ?? ''),
    linkInfo: data.has('linkInfo'), linkSuccess: data.has('linkSuccess'),
  };
}

export function readTypographyForm(form: HTMLFormElement): TypographyOptions {
  const data = new FormData(form);
  const fontFamily = String(data.get('fontFamily') ?? '').trim();
  const scale = Number(data.get('scale')) / 100;
  const weightOffset = Number(data.get('weightOffset'));
  return { fontFamily: fontFamily || undefined, scale: scale === 1 ? undefined : scale,
    weightOffset: weightOffset === 0 ? undefined : weightOffset };
}

export function createThemePlayground(target: HTMLElement) {
  const controller = createThemeController(target);
  let state: PlaygroundState = { ...initialState, scheme: controller.getScheme() };

  function fail(message: string): PlaygroundState {
    state = { ...state, message, error: true };
    return state;
  }

  function apply(overrides: ThemeOverrides, preset: string, message: string): PlaygroundState {
    try {
      controller.apply(overrides);
      state = { ...state, preset, overrides: { ...overrides }, message, error: false };
      return state;
    } catch (error) {
      return fail(error instanceof Error ? error.message : 'Unable to apply theme.');
    }
  }

  function remove(name: string): PlaygroundState {
    const token = tokenOptions.find(option => option.name === name);
    if (!token) return fail('Select a supported token.');
    const next = { ...state.overrides };
    delete next[token.name];
    return apply(next, 'Custom', `Removed ${token.name}.`);
  }

  return {
    getState(): PlaygroundState { return state; },
    selectScheme(mode: ThemeScheme): PlaygroundState {
      try {
        controller.setScheme(mode);
        state = { ...state, scheme: controller.getScheme(), message: `${mode === 'system' ? 'System' : mode === 'dark' ? 'Dark' : 'Light'} appearance selected.`, error: false };
        return state;
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'Unable to select appearance.');
      }
    },
    selectPreset(name: string): PlaygroundState {
      const preset = themePresets.find(option => option.name === name);
      if (!preset) return fail('Select a known preset.');
      return apply(preset.overrides, preset.name, `${preset.name} preset applied.`);
    },
    applyBrand(options: BrandOptions): PlaygroundState {
      try {
        const overrides = createBrandTheme(options);
        const base = overrides['--color-primary-300'];
        const hover = overrides['--eui-action-primary-hover'];
        const ratio = base && hover ? Math.min(getColorContrast('#fff', base), getColorContrast('#fff', hover)) : undefined;
        const contrast = ratio === undefined ? '' : ` White primary Button text: minimum ${ratio.toFixed(2)}:1 (base/hover).${ratio < 4.5 ? ' Below 4.5:1; review contrast.' : ''}`;
        return apply(overrides, 'Custom', `Brand palette applied.${contrast}`);
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'Unable to generate brand.');
      }
    },
    applyTypography(options: TypographyOptions): PlaygroundState {
      try {
        const overrides = createTypographyTheme(options);
        const css = target.ownerDocument.defaultView?.CSS;
        if (options.fontFamily !== undefined && css && !css.supports('font-family', options.fontFamily)) {
          return fail('Invalid font family stack. Try system-ui, sans-serif.');
        }
        const next = Object.fromEntries(Object.entries(state.overrides).filter(([name]) => !name.startsWith('--font-'))) as ThemeOverrides;
        return apply({ ...next, ...overrides }, 'Custom', 'Typography applied; other overrides retained.');
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'Unable to apply typography.');
      }
    },
    resetTypography(): PlaygroundState {
      const next = Object.fromEntries(Object.entries(state.overrides).filter(([name]) => !name.startsWith('--font-'))) as ThemeOverrides;
      return apply(next, 'Custom', 'Typography defaults restored; other overrides retained.');
    },
    setOverride(name: string, rawValue: string): PlaygroundState {
      const token = tokenOptions.find(option => option.name === name);
      if (!token) return fail('Select a supported token.');
      const value = rawValue.trim();
      if (!value) return remove(name);
      const css = target.ownerDocument.defaultView?.CSS;
      if (css && !css.supports(token.property, value)) {
        return fail(`Invalid ${token.property} value. Try ${token.example}.`);
      }
      return apply({ ...state.overrides, [token.name]: value }, 'Custom', `Applied ${token.name}.`);
    },
    remove,
    reset(): PlaygroundState {
      controller.reset();
      controller.resetScheme();
      state = { ...initialState, scheme: controller.getScheme() };
      return state;
    },
    dispose(): void { controller.dispose(); },
  };
}
