import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { EuiCheckbox, EuiInput } from 'ensemble-ui/angular';
import { EuiValueAccessor } from 'ensemble-ui/angular/forms';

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

describe('EUI Angular form adapter (compiled components)', () => {
  it('updates view, handles blur-delayed changes, required, reset and disabled state', async () => {
    const fixture = TestBed.createComponent(FormsFixture);
    fixture.detectChanges(); await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = await field(root, '#reactive');
    const control = fixture.componentInstance.group.controls.text;
    expect(input.value).toBe('initial');
    input.focus(); input.value = 'draft'; input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await Promise.resolve();
    expect(input.value).toBe('draft'); expect(control.value).toBe('initial');
    root.querySelector<HTMLElement>('#outside')!.focus(); await Promise.resolve();
    expect(control.value).toBe('draft'); expect(control.touched).toBeTrue();
    const consent = fixture.componentInstance.group.controls.consent;
    expect(consent.hasError('required')).toBeTrue();
    consent.setValue('true'); expect(consent.valid).toBeTrue();
    control.reset(); expect(control.value).toBe('initial'); expect(control.pristine).toBeTrue();
    control.disable(); fixture.detectChanges(); await fixture.whenStable();
    expect((root.querySelector('#reactive') as HTMLElement & {disabled:boolean}).disabled).toBeTrue();
    control.enable(); fixture.detectChanges(); await fixture.whenStable();
    expect((root.querySelector('#reactive') as HTMLElement & {disabled:boolean}).disabled).toBeFalse();
    fixture.destroy();
  });
  it('supports ngModel and rejects nested valueChange events', async () => {
    const fixture = TestBed.createComponent(FormsFixture);
    fixture.detectChanges(); await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const input = await field(root, '#template');
    expect(input.value).toBe('template');
    input.dispatchEvent(new CustomEvent('valueChange', {detail:'nested', bubbles:true, composed:true}));
    expect(fixture.componentInstance.text).toBe('template');
    input.value = 'edited'; input.dispatchEvent(new Event('input', { bubbles:true, composed:true }));
    expect(fixture.componentInstance.text).toBe('edited');
    fixture.componentInstance.text = 'model'; fixture.detectChanges(); await fixture.whenStable();
    expect(input.value).toBe('model'); fixture.destroy();
  });
});
