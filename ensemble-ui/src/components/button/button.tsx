import { visualVariant } from 'packages/core/utils/helpers/presentation';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Triggers actions through a styled button with size, mode, variant, disabled and loading options.
 *
 * @slot - Button label and decorative icon content inside the native button; do not nest interactive controls.
 */
@Component({
  tag: 'eui-button',
  styleUrl: "./button.scss",
  shadow: false,
})
export class EUIButton {
  @Element() hostEl!: HTMLElement;

  /** Inline CSS declaration string applied to the component’s rendered element. */
  @Prop({ attribute: "styleValue" }) styleValue?: string;
  /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
  @Prop() nativeAttrs?: Record<string, any>;
  /** Prevent user interaction. */
  @Prop() disabled: boolean = false;
  /** Pending action; blocks repeat activation. */
  @Prop() loading: boolean = false;

  private get interactionDisabled() {
    return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
  }
  /** Visual size on the shared sm, md and lg scale. */
  @Prop() size: ComponentSize = "md";
  /** Semantic button color treatment. */
  @Prop() variant: 'primary' | 'danger' | 'success' | 'warning' | 'neutral' | 'info' = 'primary';
  /** Button surface treatment: normal, outline or text-button. */
  @Prop() mode: "normal" | "outline" | "text-button" = "normal";

  @Listen('click', { capture: true })
  protected preventLockedActivation(event: Event) {
    if (!this.interactionDisabled && !this.loading) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  render() {

    const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'loading', 'size', 'variant', 'mode']);

    return (
      <Host>
        <button
          style={parseStyleString(this.styleValue)}
          {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
          disabled={this.interactionDisabled || this.loading}
          {...(this.loading ? { "aria-busy": "true" } : {})}

          class={{
            btn: true,
            [`btn--${visualVariant(this.size, ['sm', 'md', 'lg'], 'md')}`]: true,
            [`btn--${visualVariant(this.variant, ['primary', 'danger', 'success', 'warning', 'neutral', 'info'], 'primary')}`]: true,
            [`btn--${visualVariant(this.mode, ['normal', 'outline', 'text-button'], 'normal')}`]: true,
          }}
        >
          {this.loading && <eui-icon name="third-spinner" type="mini" class="eui-button-loading" aria-hidden="true" />}
          <slot />
        </button>
      </Host>
    );
  }
}