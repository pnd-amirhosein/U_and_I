import { Component, Prop, h, Host, Element, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Presents an empty-content message with optional icon and action buttons.
 *
 * @slot - Empty-state message between the component-owned icon and action buttons.
 */
@Component({
    tag: 'eui-empty-state',
    styleUrl: "./empty-state.scss",
    shadow: false,
})
export class EUIEmptyState {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Name of the icon displayed above the empty-state content. */
    @Prop() icon?: string;
    /** Label of the optional primary action. */
    @Prop({ attribute: "primaryAction" }) primaryAction?: string;
    /** Label of the optional secondary action. */
    @Prop({ attribute: "secondaryAction" }) secondaryAction?: string;

    /** Primary action activation while the displayed action is still current; emitted without a detail argument. */
    @Event() primaryClick?: EventEmitter
    /** Secondary action activation while the displayed action is still current; emitted without a detail argument. */
    @Event() secondaryClick?: EventEmitter

    private actionLabel(value: unknown): string | undefined {
        return typeof value === 'string' && value.trim() ? value : undefined;
    }

    render() {
        const primary = this.actionLabel(this.primaryAction);
        const secondary = this.actionLabel(this.secondaryAction);

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'icon',
            'primaryAction',
            'secondaryAction',
            'primaryClick',
            'secondaryClick',
        ]);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        empst: true
                    }}
                >
                    <div class="icon">
                        {this.actionLabel(this.icon) && <eui-icon type="solid" name={this.icon} aria-hidden="true" />}
                    </div>
                    <div class="content">
                        <slot />
                    </div>
                    <div class="actions">
                        {primary && <eui-button nativeAttrs={{ type: 'button' }} onClick={() => { if (this.primaryAction === primary) this.primaryClick?.emit(); }} size='md' variant='primary'>{primary}</eui-button>}
                        {secondary && <eui-button nativeAttrs={{ type: 'button' }} onClick={() => { if (this.secondaryAction === secondary) this.secondaryClick?.emit(); }} size='md' variant='primary' mode='text-button'>{secondary}</eui-button>}
                    </div>
                </div>
            </Host>
        );
    }
}