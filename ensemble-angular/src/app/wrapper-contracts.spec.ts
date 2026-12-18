import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EuiAutoComplete, EuiButton, EuiDatepicker, EuiDropdown, EuiIcon, EuiInput, EuiTab } from '@ilecy/ensemble-ui/angular';
import { EuiButton as NativeButton } from '@ilecy/ensemble-ui/components/eui-button.js';
import { EuiInput as NativeInput } from '@ilecy/ensemble-ui/components/eui-input.js';

type Country = { code: string; name: string };

// No loader, CUSTOM_ELEMENTS_SCHEMA, fake wrapper, or Forms adapter here.
// This fixture deliberately exercises the generated Angular wrapper imports.
@Component({
  standalone: true,
  imports: [EuiAutoComplete, EuiButton, EuiDatepicker, EuiDropdown, EuiInput],
  template: `
    <form>
      <eui-button id="button" [disabled]="disabled">Save profile</eui-button>
      <eui-input id="editor" name="text" valueMode="controlled" [value]="text"
        [validation]="validation" (valueChange)="onText($event)" />
      <eui-dropdown id="country" name="country" displayField="name" styleValue="width:240px"
        [data]="countries" [value]="country" (valueChange)="onCountry($event)" />
      <eui-auto-complete id="suggestion" [fetchSuggestions]="fetchSuggestions" />
      <eui-datepicker id="date" name="date" [value]="date" />
      <output id="model">{{ text }} / {{ country?.code }}</output>
    </form>
  `,
})
class WrapperFixture {
  @ViewChild(EuiInput) editor!: EuiInput;
  @ViewChild(EuiDropdown) dropdown!: EuiDropdown;
  disabled = true;
  text = 'seed';
  acceptText = false;
  readonly textEvents: Event[] = [];
  readonly countryEvents: Event[] = [];
  readonly countries: Country[] = [{ code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' }];
  country: Country | null = this.countries[0];
  date = new Date(2024, 1, 29);
  readonly validation = { custom: (value: string): boolean | string => value === 'accepted' || 'Accept the new value' };
  readonly fetchSuggestions = async (query: string) => ['Alpha', 'Beta'].filter(item => item.toLowerCase().includes(query.toLowerCase()));
  onText(event: Event) {
    this.textEvents.push(event);
    if (this.acceptText) this.text = (event as CustomEvent<string>).detail;
  }
  onCountry(event: Event) {
    this.countryEvents.push(event);
    this.country = (event as CustomEvent<Country | null>).detail;
  }
}

async function until(predicate: () => boolean, label: string) {
  const deadline = performance.now() + 5000;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error(`Angular wrapper contract timed out: ${label}`);
    await new Promise(resolve => setTimeout(resolve, 16));
  }
}
const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
const edit = (field: HTMLInputElement, value: string) => {
  field.value = value;
  field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
};

describe('EUI generated Angular wrapper contracts', () => {
  let fixture: ComponentFixture<WrapperFixture>;
  let root: HTMLElement;
  let model: WrapperFixture;
  let destroyed = false;
  beforeEach(async () => {
    destroyed = false;
    fixture = TestBed.createComponent(WrapperFixture);
    model = fixture.componentInstance;
    root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    await until(() => !!root.querySelector('#button button') && !!root.querySelector('#editor input') &&
      !!root.querySelector('#country input') && !!root.querySelector('#date input') && !!root.querySelector('#suggestion input'), 'rendered native controls');
    await settle();
  }, 15000);
  afterEach(() => {
    try {
      if (!destroyed) fixture?.destroy();
    } finally {
      // TestBed may retain its root host until the next test's renderer cleanup.
      root?.remove();
    }
  });

  it('registers individual native elements without the loader and forwards primitive and complex properties', async () => {
    for (const tag of ['eui-button', 'eui-input', 'eui-dropdown', 'eui-auto-complete', 'eui-datepicker']) {
      expect(customElements.get(tag)).toBeDefined();
    }
    expect(customElements.get('eui-button')).toBe(NativeButton);
    expect(customElements.get('eui-input')).toBe(NativeInput);
    const button = root.querySelector<HTMLButtonElement>('#button button')!;
    expect(button.disabled).toBeTrue();
    expect(button.textContent?.trim()).toBe('Save profile');
    model.disabled = false;
    fixture.detectChanges();
    await until(() => !button.disabled, 'enabled native button');
    const country = root.querySelector<HTMLElement & { data: unknown; value: unknown }>('#country')!;
    const date = root.querySelector<HTMLElement & { value: Date }>('#date')!;
    const suggestion = root.querySelector<HTMLElement & { fetchSuggestions: unknown }>('#suggestion')!;
    expect(country.data).toBe(model.countries);
    expect(country.value).toBe(model.country);
    expect(suggestion.fetchSuggestions).toBe(model.fetchSuggestions);
    expect(date.value instanceof Date).toBeTrue();
    expect(date.value.getTime()).toBe(model.date.getTime());
    model.date = new Date(2024, 2, 1);
    fixture.detectChanges();
    await until(() => new FormData(root.querySelector('form')!).get('date') === '2024-03-01', 'updated Date property and FormData');
    expect(date.value.getTime()).toBe(model.date.getTime());
  }, 15000);

  it('forwards exactly one user event to Angular and preserves controlled ownership and method proxies', async () => {
    const field = root.querySelector<HTMLInputElement>('#editor input')!;
    const host = root.querySelector('#editor')!;
    expect(field.value).toBe('seed');
    expect((await model.editor.validate()).valid).toBeFalse();
    await model.editor.setFocus();
    expect(document.activeElement).toBe(field);
    edit(field, 'rejected');
    fixture.detectChanges();
    await settle();
    expect(field.value).toBe('seed');
    expect(model.text).toBe('seed');
    expect(model.textEvents.length).toBe(1);
    model.acceptText = true;
    edit(field, 'accepted');
    fixture.detectChanges();
    await until(() => field.value === 'accepted' && model.text === 'accepted' && root.querySelector('#model')?.textContent?.includes('accepted') === true, 'accepted Angular binding');
    await settle();
    expect(model.textEvents.map(event => (event as CustomEvent<string>).detail)).toEqual(['rejected', 'accepted']);
    for (const event of model.textEvents) {
      expect(event instanceof CustomEvent).toBeTrue();
      expect(event.target).toBe(host);
      expect(event.bubbles && event.composed && !event.cancelable).toBeTrue();
    }
    expect((await model.editor.validate()).valid).toBeTrue();
    model.text = 'external';
    fixture.detectChanges();
    await until(() => field.value === 'external', 'external value');
    expect(model.textEvents.length).toBe(2);
    await model.editor.clearValue();
    fixture.detectChanges();
    await until(() => field.value === '' && model.text === '', 'clearValue proxy');
    expect(model.textEvents.length).toBe(3);
  }, 15000);

  it('preserves selected object identity and opens/closes the native popup through Angular methods', async () => {
    const popup = () => document.querySelector<HTMLElement>('.eui-dropdown-suggestions');
    const visible = () => !!popup() && popup()!.querySelectorAll('[role=option]').length === 2 && getComputedStyle(popup()!).visibility === 'visible';
    await model.dropdown.setFocus();
    await model.dropdown.open();
    await until(visible, 'open proxy');
    const original = popup();
    await model.dropdown.open();
    expect(popup()).toBe(original);
    await model.dropdown.close();
    await until(() => !popup(), 'close proxy');
    await model.dropdown.open();
    await until(visible, 'reopen proxy');
    popup()!.querySelectorAll<HTMLElement>('[role=option]')[1].click();
    fixture.detectChanges();
    await until(() => !popup() && new FormData(root.querySelector('form')!).get('country') === JSON.stringify(model.countries[1]), 'selection and FormData');
    expect(model.country).toBe(model.countries[1]);
    expect(model.countryEvents.length).toBe(1);
    expect((model.countryEvents[0] as CustomEvent<Country>).detail).toBe(model.countries[1]);
    expect(root.querySelector('#model')?.textContent).toContain('FR');
    await model.dropdown.open();
    await until(visible, 'open before teardown');
    const host = root.querySelector<HTMLElement>('#country')!;
    const portal = popup()!;
    expect(host.isConnected).toBeTrue();
    expect(portal.isConnected).toBeTrue();
    fixture.destroy();
    destroyed = true;
    const connectedAfterDestroy = host.isConnected;
    // Angular view destruction and physical DOM removal are separate boundaries.
    // Exercise native disconnection explicitly; never remove the portal ourselves.
    root.remove();
    await until(() => !host.isConnected, 'teardown detaches dropdown host');
    await until(() => !portal.isConnected && !popup(),
      `teardown removes portal (host connected immediately after fixture.destroy(): ${connectedAfterDestroy})`);
  }, 20000);
});

// Regression for deferred artwork in the Angular wrapper and nested Tab path.
@Component({
  standalone: true,
  imports: [EuiIcon, EuiTab],
  template: `
    <eui-tab id="icon-tabs" [data]="tabs" />
    <eui-icon id="micro-icon" name="user" type="micro" />
    <eui-icon id="mini-icon" name="user" type="mini" />
    <eui-icon id="outline-icon" name="user" type="outline" />
    <eui-icon id="solid-icon" name="user" type="solid" />
  `,
})
class DeferredIconFixture {
  readonly tabs = [
    { Title: 'Personal info', Icon: 'user' },
    { Title: 'Stock data', Icon: 'arrow-trending-up' },
    { Title: 'Contact', Icon: 'phone', badgeCounter: '5' },
    { Title: 'Other info', Icon: 'ellipsis-horizontal' },
  ];
}

describe('EUI Angular deferred icon contracts', () => {
  it('renders actual SVG artwork in every variant and in all four Tab items', async () => {
    const fixture = TestBed.createComponent(DeferredIconFixture);
    const root = fixture.nativeElement as HTMLElement;
    try {
      fixture.detectChanges();
      const icons = () => Array.from(root.querySelectorAll('eui-icon'));
      await until(() => icons().length === 8 && icons().every(icon => !!icon.querySelector('svg')),
        'eight deferred SVGs (four variants and four Tab items)');
      expect(root.querySelectorAll('#icon-tabs eui-icon svg').length).toBe(4);
      expect(root.textContent).not.toContain('Icon not found');
    } finally {
      fixture.destroy();
      root.remove();
    }
  }, 15000);
});
