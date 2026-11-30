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
  @Prop() alignment: "horizontal" | "vertical" = "horizontal"
  @Prop() stacked: boolean = false
  @Prop({ mutable: true }) selected?: string;

  @Event() changed!: EventEmitter<string>;

  @Watch("selected")
  protected selectedChanged() {
    this.updateSelection();
  }

  @Listen('selected')
  handleRadioSelected(event: CustomEvent<string>) {
    const radio = event.target as HTMLElement | null;
    if (radio?.tagName !== 'EUI-RADIO' || radio.closest('eui-radio-group') !== this.hostEl) return;
    this.selected = event.detail;
    this.updateSelection();
    this.changed.emit(this.selected);
  }

  private updateSelection() {

    const radios =
      this.hostEl.querySelectorAll("eui-radio");

    radios.forEach(radio => {
      if (radio.closest('eui-radio-group') !== this.hostEl) return;

      radio.checked =
        radio.value === this.selected;

    });

  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['alignment', 'stacked', 'selected']);

    return (
      <Host>
        <div
          style={parseStyleString(this.styleValue)}
          {...attrs} {...this.nativeAttrs}
          class={{
            ["rdo--group"]: true,
            [`rdo--${this.alignment}`]: true,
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