import { accessibilityLabel, withoutId } from 'packages/core/utils/helpers/accessibility';
import type { ComponentSize } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { clampNumber } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Displays determinate progress using a horizontal indicator. */
@Component({
    tag: 'eui-progressbar',
    styleUrl: "./progress-bar.scss",
    shadow: false,
})
export class EUIProgressbar {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Visual size on the shared sm, md and lg scale. */
    @Prop() size: ComponentSize = "md";
    /** Determinate progress ratio from 0 to 1, not a percentage from 0 to 100. */
    @Prop() value: number = 0;

    render() {
        // One finite percentage owns both the visual fill and accessible value.
        const percent = Number((clampNumber(this.value, 0, 1) * 100).toPrecision(15));
        const size = this.size === 'sm' || this.size === 'lg' ? this.size : 'md';

        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'value']);

        const merged = { ...attrs, ...this.nativeAttrs };
        const semantic = Object.fromEntries(Object.entries(merged).filter(([key]) => key.startsWith('aria-')));
        const visual = Object.fromEntries(Object.entries(withoutId(merged)).filter(([key]) => !key.startsWith('aria-') && key !== 'role' && key !== 'tabindex'));
        if (typeof this.nativeAttrs?.id === 'string' && this.nativeAttrs.id !== this.hostEl.id) visual.id = this.nativeAttrs.id;
        return (
            <Host {...semantic} role="progressbar"
                aria-label={semantic['aria-label'] ?? (semantic['aria-labelledby'] ? undefined : accessibilityLabel(this.hostEl, 'progress'))}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...visual}
                    class={{
                        prg: true,
                        [`prg--${size}`]: true,
                        'prg--bar': true
                    }}>
                    <div class="prg--value" style={{ "width": percent + "%" }}></div>
                </div>
            </Host>
        );
    }
}