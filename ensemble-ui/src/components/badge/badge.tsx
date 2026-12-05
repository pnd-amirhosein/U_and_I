import { visualVariant } from 'packages/core/utils/helpers/presentation';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-badge',
    styleUrl: './badge.scss',
    shadow: false,
})
export class EUIBadge {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() type: 'blank' | 'icon' | 'number' | 'text-icon' | 'text' = 'blank';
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