import { Component, Prop, h, Host, Element, State, Watch, EventEmitter, Event } from '@stencil/core';
import { stepNumericValue, toText } from 'packages/core/utils/helpers/values';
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
  @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;


  @Event() clear?: EventEmitter<any>;
  @Event() change?: EventEmitter<any>;
  @Event() keyUp?: EventEmitter<any>;
  @Event() keyDown?: EventEmitter<any>;
  @Event() keyPress?: EventEmitter<any>;

  private inputEl!: HTMLInputElement;
  @State() isValid: boolean = true;
  @State() passwordVisible: boolean = false;

  /** Watch for external value changes */
  @Watch('value')
  valueChanged(newValue: string) {
    const value = toText(newValue);
    this.isValid = this.validate(value);
    if (this.inputEl) this.inputEl.value = value;
  }

  private resetInput = () => {
    this.value = '';
    if (this.inputEl) this.inputEl.value = '';
    this.validate('');
    this.clear?.emit(null)
  };

  private validate(value: string) {
    const v = this.validation;
    if (!v) return true;

    if (v.required && !value.trim()) return false;
    if (v.minLength && value.length < v.minLength) return false;
    if (v.maxLength && value.length > v.maxLength) return false;
    if (v.pattern && !v.pattern.test(value)) return false;

    if (v.custom) {
      const result = v.custom(value);
      if (typeof result === 'string') {
        this.alert = { message: result, type: 'danger' };
        return false;
      }
      return result;
    }

    return true;
  }

  private onInput = (e: Event) => {
    const value = readInputValue(e);
    if (value === undefined) return;
    this.value = value;
    this.isValid = this.validate(this.value);
  };

  private stepValue(direction: 1 | -1) {
    const next = stepNumericValue(this.value, this.step, direction, this.min, this.max);
    if (next === undefined) return;
    this.value = next;
    this.change?.emit({ value: this.value });
  }

  private increment = () => this.stepValue(1);
  private decrement = () => this.stepValue(-1);

  render() {
    const value = toText(this.value);

    const attrs = getNativeAttributes(this.hostEl.attributes, [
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
      'keyUp',
      'keyDown',
      'keyPress',
    ]);

    return (
      <Host >
        <div class={classNames("input-wrapper", this.compact && "compact", this.hostEl.getAttribute("class"))}
          style={parseStyleString(this.styleValue)}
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
              onChange={this.change?.emit}
              onKeyUp={this.keyUp?.emit}
              onKeyDown={this.keyDown?.emit}
              onKeyPress={this.keyPress?.emit}
              {...attrs} {...this.nativeAttrs}
            />

            <span class="icon-bar">
              {/* Clear button */}
              {value.length !== 0 && this.showClear && !this.noClearButton && (
                <eui-icon
                  key="x-mark"
                  name='x-mark'
                  onClick={this.resetInput}
                  type='solid'
                  class={`clear-button`}
                ></eui-icon>
              )}

              {/* Password toggle */}
              {this.type === "password" && (
                this.passwordVisible ? (
                  <eui-icon
                    key="eye-slash"
                    name="eye-slash"
                    type="outline"
                    class={"eye-slash"}
                    onClick={() => (this.passwordVisible = !this.passwordVisible)}
                  ></eui-icon>
                ) : (
                  <eui-icon
                    key="eye"
                    name="eye"
                    type="outline"
                    class={"eye"}
                    onClick={() => (this.passwordVisible = !this.passwordVisible)}
                  ></eui-icon>
                )
              )}

              <slot name="icon-end"></slot>

              {/* Custom number controls */}
              {this.type === "number" && (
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
