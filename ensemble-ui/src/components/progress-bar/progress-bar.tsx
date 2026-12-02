import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { clampNumber } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-progressbar',
    styleUrl: "./progress-bar.scss",
    shadow: false,
})
export class EUIProgressbar {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() size: ComponentSize = "md";
    @Prop() value: number = 0;

    render() {
        const value = clampNumber(this.value, 0, 1);

        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'value']);

        const merged = { ...attrs, ...this.nativeAttrs };
        const semantic = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-')));
        const visual = Object.fromEntries(Object.entries(withoutId(merged)).filter(([key]) => !key.startsWith('aria-') && key !== 'role' && key !== 'tabindex'));
        if (typeof this.nativeAttrs?.id === 'string' && this.nativeAttrs.id !== this.hostEl.id) visual.id = this.nativeAttrs.id;
        return (
            <Host {...semantic} role="progressbar"
                aria-label={semantic['aria-label'] ?? (semantic['aria-labelledby'] ? undefined : accessibilityLabel(this.hostEl, 'progress'))}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={value * 100}>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...visual}
                    class={{
                        prg: true,
                        [`prg--${this.size}`]: true,
                        'prg--bar': true
                    }}>
                    <div class="prg--value" style={{ "width": value * 100 + "%" }}></div>
                </div>
            </Host>
        );
    }
}