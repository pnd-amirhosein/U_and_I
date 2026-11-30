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

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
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