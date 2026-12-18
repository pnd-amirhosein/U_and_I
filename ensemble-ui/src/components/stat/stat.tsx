import { displayText, isDisplayRecord, visualVariant } from 'packages/core/utils/helpers/presentation';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/** Presents supplied statistical data in a compact layout. */
@Component({
    tag: 'eui-stat',
    styleUrl: "./stat.scss",
    shadow: false,
})
export class EUIStat {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Record of named statistics; keys supply labels and values supply displayed content. */
    @Prop() data: any;
    /** Horizontal or vertical layout axis. */
    @Prop() orientation?: Orientation = "horizontal";

    render() {

        if (!isDisplayRecord(this.data)) return null;
        const data = this.data as Record<string, unknown>;

        const attrs = getNativeAttributes(this.hostEl.attributes, ['data', 'orientation']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        stt: true,
                        [`stt--${visualVariant(this.orientation, ['horizontal', 'vertical'], 'horizontal')}`]: true,
                    }}
                >
                    {Object.keys(data).map((item) => (
                        <span class="stat--item">
                            <span class="stat--data">{displayText(data[item])}</span>
                            <span class="stat--title">{item}</span>
                        </span>
                    ))}
                </div>
            </Host>
        );
    }
}