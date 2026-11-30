import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, Watch, EventEmitter, Event } from '@stencil/core';
import { stepNumericValue, toText } from 'packages/core/utils/helpers/values';
import { validateText } from 'packages/core/utils/helpers/validation';
import { readInputValue } from 'packages/core/utils/helpers/events';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import { Alert, Validation } from "packages/core/utils/helpers/types";

@Component({
  tag: 'eui-input',
  styleUrl: './input.scss',
  shadow: false,
})
export class EUIInput {
  @Element() hostEl!: HTMLElement;

  /** External value prop (mutable so it can be updated from parent) */
  @Prop({ mutable: true }) value: string = '';
  /** Explicit value ownership; fixed at initialization. */
  @Prop() valueMode?: ValueMode;
  /** Initial value for self-managed controls. */
  @Prop() defaultValue?: string;
  private controlled = false;

  @Prop() validation?: Validation;
  @Prop() alert: Alert = { message: "There's an error!", type: "danger" };
  @Prop() mode: 'normal' | 'outline' | 'text-input' = 'normal';
  @Prop() type: HTMLInputElement['type'] = 'text';
  @Prop() placeholder: string = '';
  @Prop() step: number = 1;
  @Prop() min?: number;
  @Prop() max?: number;
  @Prop() compact?: boolean = false
  @Prop({ attribute: "showClear" }) showClear?: boolean = true;
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  /** Prevent user interaction. */
  @Prop() disabled: boolean = false;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;
  /** Pending work; does not lock editable text/search controls. */
  @Prop() loading: boolean = false;

  private get interactionDisabled() {
    return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;


  @Event() clear?: EventEmitter<any>;
  @Event() change?: EventEmitter<any>;
  /** User-originated change to the domain value. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<string>;
  @Event() keyUp?: EventEmitter<any>;
  @Event() keyDown?: EventEmitter<any>;
  @Event() keyPress?: EventEmitter<any>;

  private inputEl!: HTMLInputElement;
  @State() isValid: boolean = true;
  @State() passwordVisible: boolean = false;

  componentWillLoad() {
    this.controlled = this.valueMode === 'controlled';
    if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
    if (this.controlled || this.defaultValue !== undefined) this.valueChanged(this.value);
  }

  /** Watch for external value changes */
  @Watch('value')
  valueChanged(newValue: string) {
    const value = toText(newValue);
    this.isValid = this.validate(value);
    if (this.inputEl && this.inputEl.value !== value) this.inputEl.value = value;
  }

  private resetInput = () => {
    if (this.interactionLocked) return;
    const changed = toText(this.value) !== '';
    if (!this.controlled) this.value = '';
    if (this.inputEl) this.inputEl.value = toText(this.value);
    this.isValid = this.validate(toText(this.value));
    this.clear?.emit(null);
    if (changed) this.valueChange?.emit('');
    if (this.controlled) this.valueChanged(this.value);
  };

  private validate(value: string) {
    const result = validateText(value, this.validation);
    if (typeof result === 'string') {
      this.alert = { message: result, type: 'danger' };
      return false;
    }
    return result;
  };

  private onInput = (e: Event) => {
    const value = readInputValue(e);
    if (value === undefined) return;
    if (this.interactionLocked) {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement;
      target.value = toText(this.value);
      return;
    }
    const changed = toText(this.value) !== value;
    if (!this.controlled) {
      this.value = value;
      this.isValid = this.validate(this.value);
    }
    if (changed) this.valueChange?.emit(value);
    if (this.controlled) {
      // Reconcile after the native event has finished bubbling.
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      queueMicrotask(() => {
        if (!this.hostEl.isConnected) return;
        if (target && target.value !== toText(this.value)) target.value = toText(this.value);
      });
    }
  };

  private stepValue(direction: 1 | -1) {
    if (this.interactionLocked) return;
    const next = stepNumericValue(this.value, this.step, direction, this.min, this.max);
    if (next === undefined) return;
    const changed = toText(this.value) !== next;
    if (!this.controlled) this.value = next;
    this.change?.emit({ value: next });
    if (changed) this.valueChange?.emit(next);
    if (this.controlled) this.valueChanged(this.value);
  }

  private increment = () => this.stepValue(1);
  private decrement = () => this.stepValue(-1);

  render() {
    const value = toText(this.value);

    const attrs = getNativeAttributes(this.hostEl.attributes, [
      'disabled', 'readonly', 'loading',
      'value', 'valueMode', 'defaultValue',
      'validation',
      'alert',
      'mode',
      'type',
      'placeholder',
      'step',
      'min',
      'max',
      'showClear',
      'noClearButton',
      'clear',
      'change',
      'valueChange',
      'keyUp',
      'keyDown',
      'keyPress',
    ]);

    return (
      <Host >
        <div class={classNames("input-wrapper", this.compact && "compact", this.hostEl.getAttribute("class"))}
          style={parseStyleString(this.styleValue)}
          data-eui-disabled={this.interactionDisabled ? "true" : undefined}
          data-eui-readonly={this.interactionReadonly ? "true" : undefined}
        >
          <span class={classNames("input",
            !this.isValid && this.alert.type == 'danger' && "danger",
            this.isValid && this.alert.type == 'success' && "success")}>

            <input
              ref={el => (this.inputEl = el!)}
              value={value}
              onInput={this.onInput}
              onBlur={(e) => this.hostEl.dispatchEvent(new CustomEvent('blur', { detail: e, bubbles: true }))}
              type={this.type === 'password' && this.passwordVisible ? 'text' : this.type}
              class={{
                [`input--${this.mode}`]: this.mode !== 'normal',
              }}
              onChange={e => { if (!this.interactionLocked) this.change?.emit(e); }}
              onKeyUp={this.keyUp?.emit}
              onKeyDown={this.keyDown?.emit}
              onKeyPress={this.keyPress?.emit}
              {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
              disabled={this.interactionDisabled}
              readOnly={this.interactionReadonly}
              {...(this.loading ? { "aria-busy": "true" } : {})}
            />

            <span class="icon-bar">
              {/* Clear button */}
              {!this.interactionLocked && value.length !== 0 && this.showClear && !this.noClearButton && (
                <eui-icon
                  key="x-mark"
                  name='x-mark'
                  onClick={this.resetInput}
                  type='solid'
                  class={`clear-button`}
                ></eui-icon>
              )}

              {/* Password toggle */}
              {!this.interactionDisabled && this.type === "password" && (
                this.passwordVisible ? (
                  <eui-icon
                    key="eye-slash"
                    name="eye-slash"
                    type="outline"
                    class={"eye-slash"}
                    onClick={() => { if (!this.interactionDisabled) this.passwordVisible = !this.passwordVisible; }}
                  ></eui-icon>
                ) : (
                  <eui-icon
                    key="eye"
                    name="eye"
                    type="outline"
                    class={"eye"}
                    onClick={() => { if (!this.interactionDisabled) this.passwordVisible = !this.passwordVisible; }}
                  ></eui-icon>
                )
              )}

              {this.loading && <eui-icon name="third-spinner" type="mini" class="eui-text-loading" aria-hidden="true" />}
              <slot name="icon-end"></slot>

              {/* Custom number controls */}
              {!this.interactionLocked && this.type === "number" && (
                <div class="number-controls">
                  <eui-icon
                    key="chevron-up"
                    name="chevron-up"
                    type="mini"
                    class="number-up"
                    onClick={this.increment}
                  ></eui-icon>
                  <eui-icon
                    key="chevron-down"
                    name="chevron-down"
                    type="mini"
                    class="number-down"
                    onClick={this.decrement}
                  ></eui-icon>
                </div>
              )}
            </span>
          </span>

          {/* Alerts */}
          {(!this.isValid && this.alert.type === 'danger') && (
            <span class="alert danger">
              <eui-icon name='exclamation-triangle' type='solid'></eui-icon>
              <p class="alert-text">{this.alert.message}</p>
            </span>
          )}
          {(this.isValid && this.alert.type === 'success') && (
            <span class="alert success">
              <eui-icon name='check-circle' type='solid'></eui-icon>
              <p class="alert-text">{this.alert.message}</p>
            </span>
          )}
        </div>
      </Host>
    );
  }
}
