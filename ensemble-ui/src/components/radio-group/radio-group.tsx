import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { syncRadioTabStops } from 'packages/core/utils/helpers/radioFocus';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { AttachInternals, State, Component, Prop, h, Host, Element, Event, EventEmitter, Watch, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Coordinates selection among radio options and exposes the selected form value.
 *
 * @slot - Radio options using eui-radio children with distinct values; the nearest group owns selection.
 */
@Component({
  tag: 'eui-radio-group',
  styleUrl: "./radio.scss",
  shadow: false,
    formAssociated: true,
})
export class EUIRadioGroup {
  @Element() hostEl!: HTMLElement;
  /** Native form ownership; the editor itself never submits a query. */
  @Prop({ reflect: true }) name?: string;
  /** ID of the associated native form, allowing association outside the form element. */
  @Prop({ reflect: true }) form?: string;
  /** Enables the component’s native required-value constraint; the accepted domain value determines validity. */
  @Prop({ reflect: true }) required: boolean = false;
  @AttachInternals() formInternals!: ElementInternals;
  @State() private formDisabled = false;
  private formInitial: unknown;
  private formReady = false;


  @Watch('name')
  @Watch('form')
  @Watch('required')
  @Watch('nativeAttrs')
  @Watch('disabled')
  @Watch('readonly')
  private syncFormValue() {
      syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.effectiveValue(),
          this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
          this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('input[type="radio"]:not(:disabled)'), this.name, this.form);
  }

  formDisabledCallback(disabled: boolean) {
      this.formDisabled = disabled;
      this.syncFormValue();
  }

  formResetCallback() {
      if (!this.formReady) return;
      if (!this.controlled) {
          if (this.value !== undefined) this.value = this.formInitial as string | null;
          this.selected = this.formInitial == null ? undefined : String(this.formInitial);
      }
      this.updateSelection();
      queueMicrotask(() => { if (this.hostEl.isConnected) this.updateSelection(); });
      this.syncFormValue();
  }


  /** Inline CSS declaration string applied to the component’s rendered element. */
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
  @Prop() nativeAttrs?: Record<string, any>;
  /** Prevent user interaction. */
  @Prop() disabled: boolean = false;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;

  private get interactionDisabled() {
    return this.formDisabled || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  /**
   * Legacy layout axis; orientation takes precedence when supplied.
   * @deprecated Use orientation.
   */
  @Prop() alignment: Orientation = "horizontal"
  /** Axis of the radio group; overrides alignment when supplied. */
  @Prop() orientation?: Orientation;
  /** Uses the stacked visual treatment instead of separate radio items. */
  @Prop() stacked: boolean = false
  /**
   * Legacy selected radio value; the canonical value takes precedence when defined.
   * @deprecated Use value.
   */
  @Prop({ mutable: true }) selected?: string;
  /** Selected radio value; null means no selection. Uses legacy mutable behavior in v0.0.18. */
  @Prop({ mutable: true }) value?: string | null;
  /** Explicit value ownership; fixed at initialization. */
  @Prop() valueMode?: ValueMode;
  /** Initial value for self-managed controls. */
  @Prop() defaultValue?: string | null;
  private controlled = false;

  /** Legacy accepted radio activation carrying the string value; precedes valueChange when the selection differs. */
  @Event() changed!: EventEmitter<string>;
  /** Canonical notification carrying the proposed selected radio value when it differs; the declared domain also permits null. Controlled ownership makes this a request rather than an automatic model write. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<string | null>;

  componentWillLoad() {
    this.controlled = this.valueMode === 'controlled';
    if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
    if (this.effectiveValue() === undefined) {
      const checked = Array.from(this.hostEl.querySelectorAll("eui-radio")).find(radio => (radio.checked || radio.getAttribute?.("checked") === "" || radio.getAttribute?.("checked") === "true") && radio.closest("eui-radio-group") === this.hostEl);
      if (checked) this.selected = checked.value;
    }
    this.formInitial = this.effectiveValue();
    this.formReady = true;
    this.syncFormValue();
  }

  componentDidLoad() {
    if (this.controlled || this.value !== undefined || this.selected !== undefined) this.updateSelection();
    this.syncFormValue();
  }

  componentDidRender() {
    this.syncFormValue();
    syncRadioTabStops(this.hostEl);
  }

  @Watch("value")
  @Watch("selected")
  protected selectedChanged() {
    this.updateSelection();
    this.syncFormValue();
  }

  @Listen('selected')
  handleRadioSelected(event: CustomEvent<string>) {
    const radio = event.target as HTMLElement | null;
    if (radio?.tagName !== 'EUI-RADIO' || radio.closest('eui-radio-group') !== this.hostEl) return;
    if (this.interactionLocked) {
      this.hostEl.querySelectorAll('eui-radio').forEach(child => {
        if (child.closest('eui-radio-group') !== this.hostEl) return;
        const input = child.querySelector?.<HTMLInputElement>('input[type="radio"]');
        if (input) input.checked = child.checked;
      });
      return;
    }
    const next = event.detail;
    const changed = this.effectiveValue() !== next;
    if (!this.controlled) {
      if (this.value !== undefined) this.value = next;
      this.selected = next;
    }
    this.updateSelection();
    this.syncFormValue();
    this.changed.emit(next);
    if (changed) this.valueChange?.emit(next);
  }

  private effectiveValue() {
    return this.controlled ? this.value ?? null : this.value === undefined ? this.selected : this.value;
  }

  private updateSelection() {

    const selected = this.effectiveValue();
    const radios = this.hostEl.querySelectorAll("eui-radio");

    radios.forEach(radio => {
      if (radio.closest('eui-radio-group') !== this.hostEl) return;

      radio.checked = radio.value === selected;
      const input = radio.querySelector?.<HTMLInputElement>('input[type="radio"]');
      if (input) input.checked = radio.checked;

    });

  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'alignment', 'orientation', 'stacked', 'selected', 'value', 'valueMode', 'defaultValue', 'valueChange']);

    return (
      <Host>
        <fieldset
          style={parseStyleString(this.styleValue)}
          {...withoutId(withoutFormAttributes({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) }))}
          role="radiogroup"
          aria-disabled={this.interactionDisabled ? 'true' : undefined}
          aria-readonly={this.interactionReadonly ? 'true' : undefined}
          disabled={this.interactionDisabled}
          data-eui-readonly={this.interactionReadonly ? "true" : undefined}
          class={{
            ["rdo--group"]: true,
            [`rdo--${this.orientation ?? this.alignment}`]: true,
            [`rdo--stacked`]: this.stacked,
            [`rdo--separate`]: !this.stacked,
          }}
        >
          <slot />
        </fieldset>
      </Host>
    );
  }
}