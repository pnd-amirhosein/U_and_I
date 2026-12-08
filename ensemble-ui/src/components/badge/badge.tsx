import { visualVariant } from 'packages/core/utils/helpers/presentation';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Displays compact status, text, count or icon indicators.
 *
 * @slot - Badge text, count or decorative icon; match content to the selected type.
 */
@Component({
    tag: 'eui-badge',
    styleUrl: './badge.scss',
    shadow: false,
})
export class EUIBadge {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Badge content presentation: blank, icon, number, text-icon or text. */
    @Prop() type: 'blank' | 'icon' | 'number' | 'text-icon' | 'text' = 'blank';
    /** Badge color and border treatment. */
    @Prop() color: 'primary' | 'success' | 'warning' | 'danger' | 'outline' | 'outline-filled' | 'pending' = 'primary';

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['type', 'color']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}

                    class={{
                        bdg: true,
                        [`bdg--${visualVariant(this.type, ['blank', 'icon', 'number', 'text-icon', 'text'], 'blank')}`]: true,
                        [`bdg--${visualVariant(this.color, ['primary', 'success', 'warning', 'danger', 'outline', 'outline-filled', 'pending'], 'primary')}`]: true,
                    }}
                >
                    <slot />
                </div>
            </Host>
        );
    }
}