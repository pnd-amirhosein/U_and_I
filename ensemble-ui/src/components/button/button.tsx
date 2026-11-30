import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
  tag: 'eui-button',
  styleUrl: "./button.scss",
  shadow: false,
})
export class EUIButton {
  @Element() hostEl!: HTMLElement;

  @Prop({ attribute: "styleValue" }) styleValue?: string;
  @Prop() nativeAttrs?: Record<string, any>;
  @Prop() size: ComponentSize = "md";
  @Prop() variant: 'primary' | 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'primary';
  @Prop() mode: "normal" | "outline" | "text-button" = "normal";

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'variant', 'mode']);

    return (
      <Host>
        <button
          style={parseStyleString(this.styleValue)}
          {...attrs} {...this.nativeAttrs}

          class={{
            btn: true,
            [`btn--${this.size}`]: true,
            [`btn--${this.variant}`]: true,
            [`btn--${this.mode}`]: true,
          }}
        >
          <slot />
        </button>
      </Host>
    );
  }
}