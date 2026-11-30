import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-stat',
    styleUrl: "./stat.scss",
    shadow: false,
})
export class EUIStat {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() data: any;
    @Prop() orientation?: Orientation = "horizontal";

    @State() localData: any = {}

    render() {

        if (!this.data) return (<></>)

        this.localData = this.data;

        const attrs = getNativeAttributes(this.hostEl.attributes, ['data', 'orientation']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        stt: true,
                        [`stt--${this.orientation}`]: true,
                    }}
                >
                    {Object.keys(this.localData).map((item) => (
                        <span class="stat--item">
                            <span class="stat--data">{this.localData[item]}</span>
                            <span class="stat--title">{item}</span>
                        </span>
                    ))}
                </div>
            </Host>
        );
    }
}