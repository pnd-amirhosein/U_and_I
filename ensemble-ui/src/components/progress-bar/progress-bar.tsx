import { Component, Prop, h, Host, Element, State } from '@stencil/core';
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
    @Prop() size: "sm" | "md" | "lg" = "md";
    @Prop() value: number = 0;

    @State() value_state: number = 0

    render() {
        if (0 > this.value || this.value > 1) throw "Value must be between 0 and 1!"
        else this.value_state = this.value;

        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'value']);

        return (
            <Host>
                <div
                    style={this.styleValue ? parseStyleString(this.styleValue) : undefined}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        prg: true,
                        [`prg--${this.size}`]: true,
                        'prg--bar': true
                    }}>
                    <div class="prg--value" style={{ "width": this.value_state * 100 + "%" }}></div>
                </div>
            </Host>
        );
    }
}