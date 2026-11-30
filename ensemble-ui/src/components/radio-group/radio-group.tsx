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
  /** @deprecated Use orientation. */
  @Prop() alignment: Orientation = "horizontal"
  /** Axis of the radio group; overrides alignment when supplied. */
  @Prop() orientation?: Orientation;
  @Prop() stacked: boolean = false
  /** @deprecated Use value. */
  @Prop({ mutable: true }) selected?: string;
  /** Selected radio value; null means no selection. Uses legacy mutable behavior in v0.0.18. */
  @Prop({ mutable: true }) value?: string | null;

  @Event() changed!: EventEmitter<string>;

  componentDidLoad() {
    if (this.value !== undefined) this.updateSelection();
  }

  @Watch("value")
  @Watch("selected")
  protected selectedChanged() {
    this.updateSelection();
  }

  @Listen('selected')
  handleRadioSelected(event: CustomEvent<string>) {
    const radio = event.target as HTMLElement | null;
    if (radio?.tagName !== 'EUI-RADIO' || radio.closest('eui-radio-group') !== this.hostEl) return;
    if (this.value !== undefined) this.value = event.detail;
    this.selected = event.detail;
    this.updateSelection();
    this.changed.emit(this.selected);
  }

  private updateSelection() {

    const selected = this.value === undefined ? this.selected : this.value;
    const radios = this.hostEl.querySelectorAll("eui-radio");

    radios.forEach(radio => {
      if (radio.closest('eui-radio-group') !== this.hostEl) return;

      radio.checked =
        radio.value === selected;

    });

  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['alignment', 'orientation', 'stacked', 'selected', 'value']);

    return (
      <Host>
        <div
          style={parseStyleString(this.styleValue)}
          {...attrs} {...this.nativeAttrs}
          class={{
            ["rdo--group"]: true,
            [`rdo--${this.orientation ?? this.alignment}`]: true,
            [`rdo--stacked`]: this.stacked,
            [`rdo--separate`]: !this.stacked,
          }}
        >
          <slot />
        </div>
      </Host>
    );
  }
}