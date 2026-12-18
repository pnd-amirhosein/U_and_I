import { visualVariant, backgroundImage } from 'packages/core/utils/helpers/presentation';
import type { Orientation } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Groups content in a card with optional image and layout variations.
 *
 * @slot - Card body following the component-owned image; use a .content wrapper for the provided layout and typography.
 */
@Component({
    tag: 'eui-card',
    styleUrl: "./card.scss",
    shadow: false,
})
export class EUICard {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Image source used by the card layout. */
    @Prop() img: string = "";
    /** Horizontal or vertical layout axis. */
    @Prop() orientation: Orientation = "vertical";
    /** Card presentation: classic, belt, lollipop, gem or flag. */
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