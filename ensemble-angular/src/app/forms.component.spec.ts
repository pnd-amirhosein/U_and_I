import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { EuiCheckbox, EuiInput } from '@ilecy/ensemble-ui/angular';
import { EuiValueAccessor } from '@ilecy/ensemble-ui/angular/forms';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, EuiValueAccessor, EuiInput, EuiCheckbox],
  template: `
    <form [formGroup]="group">
      <eui-input id="reactive" formControlName="text" />
      <eui-checkbox id="consent" formControlName="consent" [required]="true" />
      <button id="outside" type="button">Outside</button>
    </form>
    <eui-input id="template" [(ngModel)]="text" [ngModelOptions]="{standalone:true}" />
  `,
})
class FormsFixture {
  readonly group = new FormGroup({
    text: new FormControl('initial', { nonNullable: true, updateOn: 'blur' }),
    consent: new FormControl('partial', { nonNullable: true }),
  });
  text = 'template';
}

async function field(root: HTMLElement, id: string): Promise<HTMLInputElement> {
  for (let i = 0; i < 100; i++) {
    const input = root.querySelector<HTMLInputElement>(`${id} input`);
    if (input) return input;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error(`Stencil input did not render: ${id}`);
}

async function until(predicate: () => boolean, label: string) {
  const deadline = performance.now() + 5000;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error(`Angular form adapter timed out: ${label}`);
    await new Promise(resolve => setTimeout(resolve, 16));
  }
}

describe('EUI Angular form adapter (compiled components)', () => {
  let fixture: ComponentFixture<FormsFixture>;
  afterEach(() => {
    if (!fixture) return;
    const root = fixture.nativeElement as HTMLElement;
    try { fixture.destroy(); } finally { root.remove(); }
  });
  it('updates view, handles blur-delayed changes, required, reset and disabled state', async () => {
    fixture = TestBed.createComponent(FormsFixture);
    fixture.detectChanges(); await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = await field(root, '#reactive');
    const control = fixture.componentInstance.group.controls.text;
    await until(() => input.value === 'initial', 'initial model write');
    input.focus(); input.value = 'draft'; input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await Promise.resolve();
    await until(() => input.value === 'draft', 'pending draft'); expect(control.value).toBe('initial');
    root.querySelector<HTMLElement>('#outside')!.focus(); await Promise.resolve();
    await until(() => control.value === 'draft' && control.touched, 'blur commit and touch');
    const consent = fixture.componentInstance.group.controls.consent;
    expect(consent.hasError('required')).toBeTrue();
    consent.setValue('true'); expect(consent.valid).toBeTrue();
    control.reset(); expect(control.value).toBe('initial'); expect(control.pristine).toBeTrue();
    await until(() => input.value === 'initial', 'reset view');
    control.disable(); fixture.detectChanges(); await fixture.whenStable();
    expect((root.querySelector('#reactive') as HTMLElement & {disabled:boolean}).disabled).toBeTrue();
    control.enable(); fixture.detectChanges(); await fixture.whenStable();
    expect((root.querySelector('#reactive') as HTMLElement & {disabled:boolean}).disabled).toBeFalse();
  }, 20000);
  it('supports ngModel and rejects nested valueChange events', async () => {
    fixture = TestBed.createComponent(FormsFixture);
    fixture.detectChanges(); await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = await field(root, '#template');
    await until(() => input.value === 'template', 'ngModel initialization');
    input.dispatchEvent(new CustomEvent('valueChange', {detail:'nested', bubbles:true, composed:true}));
    expect(fixture.componentInstance.text).toBe('template');
    input.value = 'edited'; input.dispatchEvent(new Event('input', { bubbles:true, composed:true }));
    await until(() => fixture.componentInstance.text === 'edited', 'ngModel view request');
    fixture.componentInstance.text = 'model'; fixture.detectChanges(); await fixture.whenStable();
    await until(() => input.value === 'model', 'ngModel external write');
  }, 20000);
});
