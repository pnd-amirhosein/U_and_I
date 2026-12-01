import { createThemeController, type ThemeOverrides, type ThemeTokenName, type ThemeScheme } from 'ensemble-ui/theme';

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
  { name: '--color-primary-300', layer: 'Primitive', property: 'color', example: '#0066FF' },
  { name: '--color-secondary-300', layer: 'Primitive', property: 'color', example: '#5FBE71' },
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
  { name: '--icon-color', layer: 'External hook', property: 'color', example: '#A855F7' },
] as const satisfies ReadonlyArray<{ name: ThemeTokenName; layer: string; property: string; example: string }>;

export const defaultToken = tokenOptions[0].name;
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
