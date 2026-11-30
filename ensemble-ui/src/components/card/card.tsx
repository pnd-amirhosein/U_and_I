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
    @Prop() orientation: "horizontal" | "vertical" = "vertical";
    @Prop() mode: "classic" | "belt" | "lollipop" | "gem" | "flag" = 'classic';

    componentWillLoad() {
        if (this.styleValue) {
            this.hostEl.setAttribute('style', this.styleValue);
        }
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['img', 'orientation', 'mode']);

        return (
            <Host>
                <div
                    style={this.styleValue ? parseStyleString(this.styleValue) : undefined}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        crd: true,
                        [`crd--${this.orientation}`]: true,
                        [`crd--${this.mode}`]: true,
                    }}
                >
                    <div class="image" style={{ "backgroundImage": `url(${this.img})` }}></div>
                    <slot />
                </div>
            </Host>
        );
    }
}