import { withoutId } from 'packages/core/utils/helpers/accessibility';
import { syncRadioTabStops } from 'packages/core/utils/helpers/radioFocus';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, Event, EventEmitter, Watch, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
  tag: 'eui-radio-group',
  styleUrl: "./radio.scss",
  shadow: false,
})
export class EUIRadioGroup {
  @Element() hostEl!: HTMLElement;

  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  /** Prevent user interaction. */
  @Prop() disabled: boolean = false;
  /** Allow reading without user modification. */
  @Prop() readonly: boolean = false;

  private get interactionDisabled() {
    return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }

  private get interactionReadonly() {
    return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
  }

  private get interactionLocked() {
    return this.interactionDisabled || this.interactionReadonly;
  }
  /** @deprecated Use orientation. */
  @Prop() alignment: Orientation = "horizontal"
  /** Axis of the radio group; overrides alignment when supplied. */
  @Prop() orientation?: Orientation;
  @Prop() stacked: boolean = false
  /** @deprecated Use value. */
  @Prop({ mutable: true }) selected?: string;
  /** Selected radio value; null means no selection. Uses legacy mutable behavior in v0.0.18. */
  @Prop({ mutable: true }) value?: string | null;
  /** Explicit value ownership; fixed at initialization. */
  @Prop() valueMode?: ValueMode;
  /** Initial value for self-managed controls. */
  @Prop() defaultValue?: string | null;
  private controlled = false;

  @Event() changed!: EventEmitter<string>;
  /** User-originated change to the domain value. */
  @Event({ bubbles: true, composed: true, cancelable: false })
  valueChange?: EventEmitter<string | null>;

  componentWillLoad() {
    this.controlled = this.valueMode === 'controlled';
    if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
  }

  componentDidLoad() {
    if (this.controlled || this.value !== undefined) this.updateSelection();
  }

  componentDidRender() { syncRadioTabStops(this.hostEl); }

  @Watch("value")
  @Watch("selected")
  protected selectedChanged() {
    this.updateSelection();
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
      if (this.controlled) {
        const input = radio.querySelector?.<HTMLInputElement>('input[type="radio"]');
        if (input) input.checked = radio.checked;
      }

    });

  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'alignment', 'orientation', 'stacked', 'selected', 'value', 'valueMode', 'defaultValue', 'valueChange']);

    return (
      <Host>
        <fieldset
          style={parseStyleString(this.styleValue)}
          {...withoutId({ ...attrs, ...withoutInteractionFlags(this.nativeAttrs) })}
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