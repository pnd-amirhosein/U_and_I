import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractControl, NgForm, NgModel } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { FormsComponent } from './forms.component';

type Key = keyof FormsComponent['profile']['controls'];
type Host = HTMLElement & { value: unknown; disabled: boolean };
const fields: ReadonlyArray<{key: Key; tag: string; rendered: string}> = [
  { key: 'name', tag: 'eui-input', rendered: 'input' },
  { key: 'about', tag: 'eui-textarea', rendered: 'textarea' },
  { key: 'country', tag: 'eui-dropdown', rendered: 'input' },
  { key: 'city', tag: 'eui-auto-complete', rendered: 'input' },
  { key: 'tags', tag: 'eui-chips', rendered: 'input' },
  { key: 'date', tag: 'eui-datepicker', rendered: 'input' },
  { key: 'consent', tag: 'eui-checkbox', rendered: '[role="checkbox"]' },
  { key: 'plan', tag: 'eui-radio-group', rendered: 'input[type="radio"]' },
  { key: 'level', tag: 'eui-slider', rendered: '[role="slider"]' },
  { key: 'view', tag: 'eui-toggle', rendered: '[role="radio"]' },
  { key: 'accent', tag: 'eui-color-picker', rendered: '.preview' },
];

async function until(predicate: () => boolean, label: string) {
  const deadline = performance.now() + 5000;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error(`Angular Forms contract timed out: ${label}`);
    await new Promise(resolve => setTimeout(resolve, 16));
  }
}
// Shadow components render their editors outside the host's light DOM.
const renderRoot = (element: HTMLElement) => element.shadowRoot ?? element;
const settle = () => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
const request = (host: HTMLElement, value: unknown) => host.dispatchEvent(new CustomEvent('valueChange', {
  detail: value, bubbles: true, composed: true,
}));
const edit = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  field.value = value;
  field.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
};

// Use the actual showcase page, generated wrappers and secondary Forms entrypoint.
// Host-origin synthetic domain events test the CVA boundary, not the native
// interaction algorithm. Real native interactions are exercised separately.
describe('EUI Angular Forms consumer matrix', () => {
  let fixture: ComponentFixture<FormsComponent>;
  let model: FormsComponent;
  let root: HTMLElement;
  const host = (key: Key): Host => {
    const field = fields.find(entry => entry.key === key)!;
    return root.querySelector<Host>(`form ${field.tag}`)!;
  };
  const control = (key: Key): AbstractControl => model.profile.controls[key];
  const values = (): Record<Key, unknown> => ({
    name: 'Updated name', about: 'Updated notes', country: model.countries[1],
    city: 'Paris', tags: ['Stencil', 'Angular'], date: new Date(2024, 1, 29),
    consent: 'true', plan: 'pro', level: .75, view: 1, accent: '#AABBCC',
  });

  beforeEach(async () => {
    fixture = TestBed.createComponent(FormsComponent);
    root = fixture.nativeElement as HTMLElement;
    model = fixture.componentInstance;
    fixture.detectChanges();
    const mountState = () => fields.map(field => {
      const element = host(field.key);
      return { tag: field.tag, registered: !!customElements.get(field.tag),
        connected: !!element?.isConnected, shadow: !!element?.shadowRoot,
        selector: field.rendered, rendered: !!element && !!renderRoot(element).querySelector(field.rendered) };
    });
    try {
      await until(() => mountState().every(field => field.registered && field.connected && field.rendered), 'all eleven rendered hosts');
    } catch (error) {
      throw new Error(`${String(error)}; mount state: ${JSON.stringify(mountState())}`);
    }
    await settle();
  }, 15000);
  afterEach(() => {
    try { fixture?.destroy(); } finally { root?.remove(); }
  });

  it('writes all eleven domain values silently through real Angular FormControls', async () => {
    const expected = values();
    const emitted: unknown[] = [];
    const subscription = model.profile.valueChanges.subscribe(value => emitted.push(value));
    try {
      for (const {key} of fields) control(key).setValue(expected[key], {emitEvent: false});
      fixture.detectChanges(); await settle();
      for (const {key} of fields) {
        expect(host(key).value).withContext(`${key}: native property`).toEqual(expected[key]);
        expect(control(key).value).withContext(`${key}: model`).toEqual(expected[key]);
        expect(control(key).pristine).withContext(`${key}: silent write`).toBeTrue();
      }
      expect(emitted.length).toBe(0);
      expect(host('country').value).toBe(expected.country);
      expect(host('tags').value).not.toBe(expected.tags);
      expect(host('date').value).not.toBe(expected.date);
      expect(renderRoot(host('name')).querySelector('input')!.value).toBe(expected.name as string);
      expect(renderRoot(host('about')).querySelector('textarea')!.value).toBe(expected.about as string);
      expect(renderRoot(host('country')).querySelector('input')!.value).toBe('France');
      expect(renderRoot(host('consent')).querySelector('[role="checkbox"]')!.getAttribute('aria-checked')).toBe('true');
      expect(renderRoot(host('view')).querySelectorAll('[role="radio"]')[1].getAttribute('aria-checked')).toBe('true');
    } finally { subscription.unsubscribe(); }
  }, 15000);

  it('accepts one canonical request per immediate control and ignores nested editor events', async () => {
    const expected = values();
    // Name is configured with updateOn: blur; the separate real-input spec
    // exercises its deferred model commit rather than treating it as immediate.
    for (const {key, rendered} of fields.filter(field => field.key !== 'name')) {
      const target = host(key);
      const field = control(key);
      const previous = field.value;
      const emitted: unknown[] = [];
      const subscription = field.valueChanges.subscribe(value => emitted.push(value));
      try {
        request(renderRoot(target).querySelector<HTMLElement>(rendered)!, expected[key]);
        expect(field.value).withContext(`${key}: nested request ignored`).toEqual(previous);
        expect(emitted.length).toBe(0);
        request(target, expected[key]);
        fixture.detectChanges(); await settle();
        expect(field.value).withContext(`${key}: domain value`).toEqual(expected[key]);
        expect(target.value).withContext(`${key}: accepted view value`).toEqual(expected[key]);
        expect(emitted).withContext(`${key}: exactly once`).toEqual([expected[key]]);
        expect(field.dirty).withContext(`${key}: dirty`).toBeTrue();
        if (key === 'country') expect(field.value).toBe(expected.country);
      } finally { subscription.unsubscribe(); }
    }
  }, 15000);

  it('disables, enables and resets every field without accepting disabled requests', async () => {
    const initial = model.profile.getRawValue();
    const expected = values();
    for (const {key} of fields) control(key).setValue(expected[key], {emitEvent: false});
    model.profile.disable({emitEvent: false});
    fixture.detectChanges(); await settle();
    for (const {key} of fields) {
      expect(host(key).disabled).withContext(`${key}: disabled`).toBeTrue();
      expect(control(key).disabled).toBeTrue();
      request(host(key), initial[key]);
      expect(control(key).value).withContext(`${key}: disabled model unchanged`).toEqual(expected[key]);
      expect(host(key).value).withContext(`${key}: disabled view unchanged`).toEqual(expected[key]);
    }
    model.profile.enable({emitEvent: false});
    model.profile.reset(initial, {emitEvent: false});
    fixture.detectChanges(); await settle();
    for (const {key} of fields) {
      expect(host(key).disabled).withContext(`${key}: enabled`).toBeFalse();
      expect(host(key).value).withContext(`${key}: reset view`).toEqual(initial[key]);
      expect(control(key).pristine).toBeTrue();
      expect(control(key).untouched).toBeTrue();
    }
    expect(model.profile.controls.consent.hasError('required')).toBeTrue();
  }, 15000);

  it('commits real textarea, checkbox, slider and toggle interactions to the Angular model', async () => {
    edit(renderRoot(host('about')).querySelector('textarea')!, 'Edited notes');
    await until(() => control('about').value === 'Edited notes', 'textarea input');
    renderRoot(host('consent')).querySelector<HTMLElement>('[role="checkbox"]')!.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true}));
    await until(() => control('consent').value === 'true', 'checkbox state');
    expect(control('consent').valid).toBeTrue();
    renderRoot(host('level')).querySelector<HTMLElement>('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', {key: 'End', bubbles: true}));
    await until(() => control('level').value === 1, 'slider keyboard request');
    renderRoot(host('view')).querySelectorAll<HTMLElement>('[role="radio"]')[1].click();
    await until(() => control('view').value === 1, 'toggle click');
    fixture.detectChanges(); await settle();
    for (const key of ['about', 'consent', 'level', 'view'] as const) expect(control(key).dirty).toBeTrue();
  }, 25000);

  it('handles named template-driven control writes, touch, disabled state and form reset', async () => {
    const form = fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
    const binding = fixture.debugElement.query(By.directive(NgModel)).injector.get(NgModel);
    await until(() => !!root.querySelector('#forms-nickname input'), 'named ngModel native input');
    const input = root.querySelector<HTMLInputElement>('#forms-nickname input')!;
    await until(() => form.controls['nickname'] === binding.control && input.value === 'Alex', 'named ngModel initialization');
    input.focus(); edit(input, 'Edited nickname');
    await until(() => model.nickname === 'Edited nickname' && binding.dirty === true, 'ngModel view request');
    input.closest('form')!.querySelector<HTMLButtonElement>('button[type="reset"]')!.focus();
    await until(() => binding.touched === true, 'ngModel touch');
    binding.control.disable(); fixture.detectChanges();
    await until(() => input.disabled && binding.disabled === true, 'ngModel disable');
    binding.control.enable(); fixture.detectChanges();
    await until(() => !input.disabled && binding.enabled === true, 'ngModel enable');
    form.resetForm({nickname: 'Reset nickname'}); fixture.detectChanges();
    await until(() => input.value === 'Reset nickname' && binding.control.value === 'Reset nickname', 'template form reset');
    expect(model.nickname).toBe('Reset nickname');
    expect(binding.pristine).toBeTrue();
    expect(binding.untouched).toBeTrue();
  }, 25000);
});
