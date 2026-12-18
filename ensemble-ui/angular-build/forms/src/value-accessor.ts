import { booleanAttribute, Directive, ElementRef, forwardRef, Input, NgZone } from '@angular/core';
import type { OnDestroy } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { AbstractControl, ControlValueAccessor, ValidationErrors, Validator } from '@angular/forms';
import { ValueBridge } from './value-bridge';
import type { ValueHost } from './value-bridge';

/** EUI's checkbox uses four string states, not Angular's boolean checkbox value. */
export function euiCheckboxRequired(control: { readonly value: unknown }): ValidationErrors | null {
  return control.value === 'true' ? null : { required: true };
}

/** Import with EUI wrappers and FormsModule or ReactiveFormsModule. */
@Directive({
  standalone: true,
  selector: 'eui-input[formControlName],eui-input[formControl],eui-input[ngModel],' +
    'eui-textarea[formControlName],eui-textarea[formControl],eui-textarea[ngModel],' +
    'eui-checkbox[formControlName],eui-checkbox[formControl],eui-checkbox[ngModel],' +
    'eui-radio-group[formControlName],eui-radio-group[formControl],eui-radio-group[ngModel],' +
    'eui-slider[formControlName],eui-slider[formControl],eui-slider[ngModel],' +
    'eui-toggle[formControlName],eui-toggle[formControl],eui-toggle[ngModel],' +
    'eui-dropdown[formControlName],eui-dropdown[formControl],eui-dropdown[ngModel],' +
    'eui-auto-complete[formControlName],eui-auto-complete[formControl],eui-auto-complete[ngModel],' +
    'eui-chips[formControlName],eui-chips[formControl],eui-chips[ngModel],' +
    'eui-datepicker[formControlName],eui-datepicker[formControl],eui-datepicker[ngModel],' +
    'eui-color-picker[formControlName],eui-color-picker[formControl],eui-color-picker[ngModel]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => EuiValueAccessor), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => EuiValueAccessor), multi: true },
  ],
})
export class EuiValueAccessor implements ControlValueAccessor, Validator, OnDestroy {
  private readonly bridge: ValueBridge;
  private readonly checkbox: boolean;
  private requiredValue = false;
  private validatorChanged: () => void = () => {};

  @Input({ transform: booleanAttribute })
  set required(value: boolean) {
    this.requiredValue = value;
    this.validatorChanged();
  }
  get required(): boolean { return this.requiredValue; }

  constructor(element: ElementRef<ValueHost>, zone: NgZone) {
    this.checkbox = element.nativeElement.localName === 'eui-checkbox';
    this.bridge = zone.runOutsideAngular(() => new ValueBridge(element.nativeElement, fn => zone.run(fn)));
  }

  writeValue(value: unknown): void { this.bridge.writeValue(value); }
  registerOnChange(fn: (value: unknown) => void): void { this.bridge.registerOnChange(fn); }
  registerOnTouched(fn: () => void): void { this.bridge.registerOnTouched(fn); }
  setDisabledState(disabled: boolean): void { this.bridge.setDisabledState(disabled); }
  validate(control: AbstractControl): ValidationErrors | null {
    return this.checkbox && this.requiredValue ? euiCheckboxRequired(control) : null;
  }
  registerOnValidatorChange(fn: () => void): void { this.validatorChanged = fn; }
  ngOnDestroy(): void { this.bridge.destroy(); this.validatorChanged = () => {}; }
}
