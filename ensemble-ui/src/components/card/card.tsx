import { visualVariant, backgroundImage } from 'packages/core/utils/helpers/presentation';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-card',
    styleUrl: "./card.scss",
    shadow: false,
})
export class EUICard {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() img: string = "";
    @Prop() orientation: Orientation = "vertical";
    @Prop() mode: "classic" | "belt" | "lollipop" | "gem" | "flag" = 'classic';

    componentWillLoad() {
        if (typeof this.styleValue === 'string' && this.styleValue) {
            this.hostEl.setAttribute('style', this.styleValue);
        }
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['img', 'orientation', 'mode']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        crd: true,
                        [`crd--${visualVariant(this.orientation, ['horizontal', 'vertical'], 'vertical')}`]: true,
                        [`crd--${visualVariant(this.mode, ['classic', 'belt', 'lollipop', 'gem', 'flag'], 'classic')}`]: true,
                    }}
                >
                    <div class="image" style={{ "backgroundImage": backgroundImage(this.img) }}></div>
                    <slot />
                </div>
            </Host>
        );
    }
}