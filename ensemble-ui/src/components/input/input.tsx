import { NativeResetBridge, disabledByFieldset } from 'packages/core/utils/helpers/nativeForms';
import { accessibleId, accessibilityLabel, FieldLabelBridge, iconAction, nativeFieldAttributes } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import { Method, Component, Prop, h, Host, Element, State, Watch, EventEmitter, Event } from '@stencil/core';
import { stepNumericValue, toText } from 'packages/core/utils/helpers/values';
import { evaluateTextValidation, resolveValidationAlert } from 'packages/core/utils/helpers/validation';
import { normalizeTextFieldAttributes, TextComposition } from 'packages/core/utils/helpers/textEditing';
import { readInputValue } from 'packages/core/utils/helpers/events';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import type { Alert, Validation, ValidationDisplay, ValidationResult } from "packages/core/utils/helpers/types";

/**
 * Edits a single-line input value with validation and interaction-state options.
 *
 * @slot icon-end - Trailing adornment in the editor icon area; consumer-supplied actions require their own accessible name, keyboard behavior and disabled-state handling.
 */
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

  /** Synchronous text validation rules, including required, length, pattern and custom callback checks. */
  @Prop() validation?: Validation;
  /** External invalid state; false never overrides a failed local rule. */
  @Prop() invalid: boolean = false;
  /** Optional error text override, including an intentional empty string. */
  @Prop() errorMessage?: string;
  /** Show local feedback immediately or after the first enabled blur. */
  @Prop() validationDisplay: ValidationDisplay = 'immediate';
  /** Fallback validation feedback configuration with a message and danger or success type. */
  @Prop() alert: Alert = { message: "There's an error!", type: "danger" };
  /** Input surface treatment: normal, outline or text-input. */
  @Prop() mode: 'normal' | 'outline' | 'text-input' = 'normal';
  /** Native input type; number and password also enable component-specific controls. */
  @Prop() type: HTMLInputElement['type'] = 'text';
  /** Hint displayed when the text editor is empty; not a replacement for an accessible label. */
  @Prop() placeholder: string = '';
  /** Numeric increment used by number-mode step actions. */
  @Prop() step: number = 1;
  /** Lower numeric bound used by number-mode step actions. */
  @Prop() min?: number;
  /** Upper numeric bound used by number-mode step actions. */
  @Prop() max?: number;
  /** Uses the compact visual layout. */
  @Prop() compact?: boolean = false
  /** Allows the clear action for nonempty editable content unless noClearButton suppresses it. */
  @Prop({ attribute: "showClear" }) showClear?: boolean = true;
  /** Inline CSS declaration string applied to the component’s rendered element. */
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
  @Prop() nativeAttrs?: Record<string, any>;
  /** Prevent user interaction. */
  @Prop() disabled: boolean = false;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;
  /** Pending work; does not lock editable text/search controls. */
  @Prop() loading: boolean = false;

  private get interactionDisabled() {
    return disabledByFieldset(this.hostEl) || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  /** Hides the editor’s clear action without changing its accepted value. */
  @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;


  /** Legacy clear-action notification with null detail; precedes valueChange if the accepted text differs from empty. */
  @Event() clear?: EventEmitter<any>;
  /** Legacy mixed-payload notification: native change Event or { value: string } for numeric step actions. Use valueChange for model synchronization. */
  @Event() change?: EventEmitter<any>;
  /** Canonical text notification carrying the proposed string (including numeric text); emitted on committed edits, clear or step when the value differs. IME drafts are not committed. Controlled ownership makes this a request rather than an automatic model write. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<string>;
  /** Forwarded native keyup KeyboardEvent in detail; not a value-change notification. */
  @Event() keyUp?: EventEmitter<any>;
  /** Forwarded native keydown KeyboardEvent in detail; not a value-change notification. */
  @Event() keyDown?: EventEmitter<any>;
  /** Forwarded native keypress KeyboardEvent in detail; browser-dependent legacy keyboard event. */
  @Event() keyPress?: EventEmitter<any>;

  private inputEl!: HTMLInputElement;
  private labelBridge = new FieldLabelBridge();
  private nativeReset = new NativeResetBridge();
  private formInitial = '';
  private composition = new TextComposition();
  private numberDraft = false;

  // Search editors also protect their native IME draft; non-search compound
  // editors retain their existing input-event behavior.
  private get ownsComposition() {
    return this.hostEl.getAttribute('data-eui-form-editor') !== 'true' || this.hostEl.getAttribute('data-eui-search-editor') === 'true';
  }

  @Watch('invalid')
  @Watch('errorMessage')
  @Watch('alert')
  @Watch('disabled')
  @Watch('readonly')
  @Watch('nativeAttrs')
  private syncNativeValidity() {
    if (this.interactionLocked) {
      this.composition.cancel();
      this.discardNumberDraft();
    }
    if (!this.inputEl?.setCustomValidity) return;
    const alert = resolveValidationAlert(this.validationResult, this.alert, this.invalid, this.errorMessage, true);
    this.inputEl.setCustomValidity(!this.interactionLocked && alert?.type === 'danger' ? (alert.message || 'Invalid value.') : '');
  }

  private syncNativeForm() {
    this.syncNativeValidity();
    if (this.inputEl && !this.composition.drafting && !this.numberDraft) {
      const accepted = toText(this.value);
      // A render can coalesce a draft write and a parent reset into the same
      // virtual value. Reconcile the live editor, not just its default value.
      if (this.controlled && this.inputEl.value !== accepted) this.inputEl.value = accepted;
      this.inputEl.defaultValue = this.controlled || this.hostEl.getAttribute('data-eui-form-editor') === 'true' ? accepted : this.formInitial;
    }
    this.nativeReset.sync(this.inputEl, () => {
      this.composition.cancel();
      this.discardNumberDraft();
      const editor = this.hostEl.getAttribute('data-eui-form-editor') === 'true';
      if (!editor && !this.controlled) this.commitText(this.formInitial);
      if (!editor) this.validationBlurred = false;
      this.inputEl.value = toText(this.value);
      this.syncNativeValidity();
    });
  }


  connectedCallback() {
    this.syncLabel();
    this.syncNativeForm();
  }

  componentDidRender() {
    this.syncLabel();
    this.syncNativeForm();
  }

  disconnectedCallback() {
    this.labelBridge.clear();
    this.nativeReset.clear();
    this.composition.clear();
    this.discardNumberDraft();
  }

  private syncLabel() {
    this.labelBridge.sync(this.hostEl, this.inputEl, () => {
      if (!this.interactionDisabled) focusNativeControl(this.hostEl, this.inputEl);
    });
  }

  @State() validationResult: ValidationResult = { valid: true };
  @State() validationBlurred: boolean = false;
  private committingText = false;
  @State() passwordVisible: boolean = false;

  componentWillLoad() {
    this.controlled = this.valueMode === 'controlled';
    if (!this.controlled && this.defaultValue !== undefined) {
      this.commitText(this.defaultValue);
    } else {
      this.valueChanged(this.value);
    }
    this.formInitial = toText(this.value);
  }

  /** A number input may expose an empty value while the user is typing an
   * incomplete exponent or sign. Preserve that native draft, not a fake clear. */
  private discardNumberDraft() {
    if (!this.numberDraft) return;
    this.numberDraft = false;
    if (this.inputEl) this.inputEl.value = toText(this.value);
  }

  @Watch('type')
  protected onTypeChanged() {
    this.discardNumberDraft();
    this.composition.cancel();
  }

  /** Watch for external value changes */
  @Watch('value')
  valueChanged(newValue: string) {
    const value = toText(newValue);
    if (!this.committingText) {
      this.composition.supersede(value);
      this.discardNumberDraft();
      this.updateValidation();
    }
    if (this.inputEl && !this.composition.drafting && this.inputEl.value !== value) this.inputEl.value = value;
    if (this.inputEl && this.controlled && !this.composition.drafting) this.inputEl.defaultValue = value;
  }

  private resetInput = () => {
    if (this.interactionLocked) return;
    this.composition.cancel();
    this.discardNumberDraft();
    const changed = toText(this.value) !== '';
    if (!this.controlled) this.commitText('');
    if (this.inputEl) this.inputEl.value = toText(this.value);
    this.clear?.emit(null);
    if (changed) this.valueChange?.emit('');
    if (this.controlled && this.inputEl) this.inputEl.value = toText(this.value);
  };

  @Watch('validation')
  protected updateValidation() {
    const next = evaluateTextValidation(toText(this.value), this.validation);
    const current = this.validationResult;
    // Keep running the validator, including consumer callbacks, but don't
    // schedule a reactive update for an identical result.
    if (next.valid !== current.valid || (!next.valid && !current.valid && next.message !== current.message)) {
      this.validationResult = next;
    }
    this.syncNativeValidity();
  }

  private commitText(value: string) {
    // Stencil's value watcher is synchronous. Evaluate exactly once for a
    // local edit, and still evaluate no-op actions such as clearing empty text.
    this.committingText = true;
    try {
      this.value = value;
    } finally {
      this.committingText = false;
    }
    this.updateValidation();
  }

  private clearAction = () => {
    const focused = (this.hostEl.getRootNode?.() as Document | ShadowRoot | undefined)?.activeElement;
    const restore = focused?.classList.contains('clear-button') && this.hostEl.contains(focused);
    this.resetInput();
    if (restore && !this.interactionDisabled) focusNativeControl(this.hostEl, this.inputEl);
  };

  private togglePassword = () => {
    if (!this.interactionDisabled) this.passwordVisible = !this.passwordVisible;
  };

  private onBlur = (e: FocusEvent) => {
    if (this.composition.pending) this.onCompositionEnd(e);
    this.discardNumberDraft();
    if (!this.interactionDisabled) {
      this.validationBlurred = true;
      this.updateValidation();
    }
    this.hostEl.dispatchEvent(new CustomEvent('blur', { detail: e, bubbles: true }));
  };

  private onCompositionStart = () => {
    if (this.ownsComposition && !this.interactionLocked) this.composition.start(toText(this.value));
  };

  private onBeforeInput = (event: InputEvent) => this.composition.beforeInput(event);

  private onCompositionEnd = (event: Event) => {
    if (!this.composition.pending) return;
    const target = event.target as HTMLInputElement | HTMLTextAreaElement | null;
    const value = readInputValue(event);
    if (value === undefined) { this.composition.clear(); return; }
    if (this.interactionLocked) this.composition.cancel();
    if (this.composition.finish(value)) this.acceptInput(value, target);
    else if (target) target.value = toText(this.value);
  };

  private onInput = (e: Event) => {
    const value = readInputValue(e);
    if (value === undefined) return;
    const target = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (this.interactionLocked) {
      this.composition.cancel();
      this.discardNumberDraft();
      target.value = toText(this.value);
      return;
    }
    if (this.ownsComposition) {
      const action = this.composition.input(value, (e as InputEvent).isComposing === true, toText(this.value));
      if (action === 'draft') return;
      if (action === 'ignore') { target.value = toText(this.value); return; }
    }
    if (this.type === 'number' && (target as HTMLInputElement).validity?.badInput) {
      this.numberDraft = true;
      return;
    }
    this.numberDraft = false;
    this.acceptInput(value, target);
  };

  private acceptInput(value: string, target: HTMLInputElement | HTMLTextAreaElement | null) {
    const changed = toText(this.value) !== value;
    if (!this.controlled) this.commitText(value);
    // A synchronous form submission from a listener sees the accepted value.
    if (this.controlled && target?.form) target.value = toText(this.value);
    const revision = this.composition.version;
    if (changed) this.valueChange?.emit(value);
    if (this.controlled) {
      // A previous edit must not reconcile over a newer composition or reset.
      queueMicrotask(() => {
        if (!this.hostEl.isConnected || revision !== this.composition.version || this.composition.drafting || this.numberDraft) return;
        if (target && target.value !== toText(this.value)) target.value = toText(this.value);
      });
    }
  }

  private stepValue(direction: 1 | -1) {
    if (this.interactionLocked) return;
    const next = stepNumericValue(this.value, this.step, direction, this.min, this.max);
    if (next === undefined) return;
    this.composition.cancel();
    this.discardNumberDraft();
    const changed = toText(this.value) !== next;
    if (!this.controlled) this.commitText(next);
    this.change?.emit({ value: next });
    if (changed) this.valueChange?.emit(next);
    if (this.controlled && this.inputEl) this.inputEl.value = toText(this.value);
  }

  private increment = () => this.stepValue(1);
  private decrement = () => this.stepValue(-1);

  /** Focus the native text control when enabled. Readonly controls may be focused. */
  @Method()
  async setFocus(): Promise<void> {
    if (this.interactionDisabled) return;
    focusNativeControl(this.hostEl, this.inputEl);
  }

  /** Request an empty text value, respecting interaction locks and ownership. */
  @Method()
  async clearValue(): Promise<void> {
    if (!this.hostEl.isConnected || this.interactionLocked || (toText(this.value) === '' && !this.composition.pending && !this.numberDraft)) return;
    this.resetInput();
  }

  /** Evaluate the accepted value and reveal feedback without emitting a blur or value event. */
  @Method()
  async validate(): Promise<ValidationResult> {
    this.updateValidation();
    this.validationBlurred = true;
    const alert = resolveValidationAlert(this.validationResult, this.alert, this.invalid, this.errorMessage, true);
    if (alert?.type === 'danger') return { valid: false, message: alert.message };
    // Native constraints (required, pattern, type, min/max/step) are
    // independent of EUI's custom rules. Read validity without firing invalid.
    const native = this.inputEl;
    if (!this.composition.drafting && native?.willValidate && !native.validity.valid) {
      return { valid: false, message: native.validationMessage };
    }
    return { valid: true };
  }

  render() {
    const value = toText(this.value);
    const alert = resolveValidationAlert(
      this.validationResult, this.alert, this.invalid, this.errorMessage,
      this.validationDisplay !== 'blur' || this.validationBlurred,
    );

    const attrs = getNativeAttributes(this.hostEl.attributes, [
      'disabled', 'readonly', 'loading',
      'value', 'valueMode', 'defaultValue',
      'validation', 'invalid', 'errorMessage', 'validationDisplay',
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

    const description = alert && alert.message !== '' ? accessibleId(this.hostEl, 'message') : undefined;
    const fieldAttrs = normalizeTextFieldAttributes(nativeFieldAttributes(this.hostEl, attrs, withoutInteractionFlags(this.nativeAttrs), description));

    return (
      <Host >
        <div class={classNames("input-wrapper", this.compact && "compact", this.hostEl.getAttribute("class"))}
          style={parseStyleString(this.styleValue)}
          data-eui-disabled={this.interactionDisabled ? "true" : undefined}
          data-eui-readonly={this.interactionReadonly ? "true" : undefined}
        >
          <span class={classNames("input", alert?.type)}>

            <input
              ref={el => (this.inputEl = el!)}
              value={(this.composition.drafting || this.numberDraft) && this.inputEl ? this.inputEl.value : value}
              placeholder={this.placeholder}
              onInput={this.onInput}
              {...{ onBeforeinput: this.onBeforeInput }}
              onCompositionstart={this.onCompositionStart}
              onCompositionend={this.onCompositionEnd}
              onBlur={this.onBlur}
              min={this.type === "number" ? this.min : undefined}
              max={this.type === "number" ? this.max : undefined}
              step={this.type === "number" ? this.step : undefined}
              type={this.type === 'password' && this.passwordVisible ? 'text' : this.type}
              class={{
                [`input--${this.mode}`]: this.mode !== 'normal',
              }}
              onChange={e => { if (!this.interactionLocked) this.change?.emit(e); }}
              onKeyUp={this.keyUp?.emit}
              onKeyDown={this.keyDown?.emit}
              onKeyPress={this.keyPress?.emit}
              {...fieldAttrs}
              disabled={this.disabled || nativeFlag(this.nativeAttrs, 'disabled')}
              readOnly={this.interactionReadonly}
              {...(alert?.type === 'danger' ? { "aria-invalid": "true" } : {})}
              {...(this.loading ? { "aria-busy": "true" } : {})}
            />

            <span class="icon-bar">
              {/* Clear button */}
              {!this.interactionLocked && value.length !== 0 && this.showClear && !this.noClearButton && (
                <eui-icon
                  key="x-mark"
                  name='x-mark'
                  onClick={this.clearAction}
                  {...iconAction(accessibilityLabel(this.hostEl, 'clear'), this.clearAction)}
                  type='solid'
                  class={`clear-button`}
                ></eui-icon>
              )}

              {/* Password toggle */}
              {!this.interactionDisabled && this.type === "password" && (
                <eui-icon
                  key="password-toggle"
                  name={this.passwordVisible ? 'eye-slash' : 'eye'}
                  type="outline"
                  class={this.passwordVisible ? 'eye-slash' : 'eye'}
                  onClick={this.togglePassword}
                  {...iconAction(accessibilityLabel(this.hostEl, this.passwordVisible ? 'hide' : 'show'), this.togglePassword)}
                ></eui-icon>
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
                    {...iconAction(accessibilityLabel(this.hostEl, 'increment'), this.increment)}
                  ></eui-icon>
                  <eui-icon
                    key="chevron-down"
                    name="chevron-down"
                    type="mini"
                    class="number-down"
                    onClick={this.decrement}
                    {...iconAction(accessibilityLabel(this.hostEl, 'decrement'), this.decrement)}
                  ></eui-icon>
                </div>
              )}
            </span>
          </span>

          {/* Alerts */}
          {alert?.type === 'danger' && alert.message !== '' && (
            <span class="alert danger">
              <eui-icon name='exclamation-triangle' type='solid' aria-hidden="true"></eui-icon>
              <p class="alert-text" id={description}>{alert.message}</p>
            </span>
          )}
          {alert?.type === 'success' && (
            <span class="alert success">
              <eui-icon name='check-circle' type='solid' aria-hidden="true"></eui-icon>
              <p class="alert-text" id={description}>{alert.message}</p>
            </span>
          )}
        </div>
      </Host>
    );
  }
}
