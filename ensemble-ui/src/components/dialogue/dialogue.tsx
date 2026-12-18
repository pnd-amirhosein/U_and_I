import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { accessibleId, withoutId } from 'packages/core/utils/helpers/accessibility';
import { navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { parseStyleString } from '../../../packages/core/utils/helpers/parseStyle'

/**
 * Presents a message with body and footer content in a dialogue.
 *
 * @slot body - Main message or application-owned content below the heading.
 * @slot footer - Application-owned actions or supporting content below the body.
 */
@Component({
    tag: 'eui-dialogue',
    styleUrl: "./dialogue.scss",
    shadow: false,
})
export class EUIDialogue {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Semantic color treatment for the dialogue. */
    @Prop() variant: 'primary' | 'danger' | 'success' | 'warning' | 'info' = 'primary';
    /** Text displayed in the dialogue heading. */
    @Prop({ attribute: 'headerMessage' }) headerMessage: string = "MESSAGE!"

    render() {

        const variantIcons = {
            primary: <eui-icon name="exclamation-circle" type="solid" aria-hidden="true" />,
            info: <eui-icon name="exclamation-circle" type="solid" aria-hidden="true" />,
            danger: <eui-icon name="x-circle" type="solid" aria-hidden="true" />,
            success: <eui-icon name="check-circle" type="solid" aria-hidden="true" />,
            warning: <eui-icon name="exclamation-triangle" type="solid" aria-hidden="true" />,
        };

        const variant = (['primary', 'danger', 'success', 'warning', 'info'] as const).includes(this.variant) ? this.variant : 'primary';
        const heading = typeof this.headerMessage === 'string' ? this.headerMessage : '';
        const hasHeading = heading.trim().length > 0;
        const attrs = withoutId({ ...getNativeAttributes(this.hostEl.attributes, ['variant', 'headerMessage']), ...this.nativeAttrs });
        const headingId = accessibleId(this.hostEl, 'dialogue-heading');
        const nativeId = this.nativeAttrs?.id !== this.hostEl.id ? this.nativeAttrs?.id : undefined;
        // This is an inline message panel, not a modal lifecycle owner.
        // Explicit roles on a consumer-owned host remain on that host.
        const hostRole = this.hostEl.getAttribute('role');
        const { role, 'aria-modal': modal, 'aria-label': label, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, ...panelAttrs } = attrs;
        const panelRole = hostRole ? undefined : role ?? 'group';
        const fallbackName = navigationName(this.hostEl, 'Message', 'پیام');

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...panelAttrs}
                    id={nativeId}
                    role={panelRole as string | undefined}
                    aria-modal={!hostRole && (role === 'dialog' || role === 'alertdialog') ? modal as string | undefined : undefined}
                    aria-describedby={!hostRole ? describedBy as string | undefined : undefined}
                    aria-label={!hostRole ? (label || (!labelledBy && !hasHeading ? fallbackName : undefined)) as string | undefined : undefined}
                    aria-labelledby={!hostRole ? (labelledBy || (!label && hasHeading ? headingId : undefined)) as string | undefined : undefined}
                    class={{
                        dlg: true,
                        [`dlg--${variant}`]: true,
                    }}
                >
                    <header class="dlg--header">
                        {variantIcons[variant]}
                        <span class="header-value" id={headingId}>{heading}</span>
                    </header>

                    <section class="dlg--body">
                        <slot name="body"></slot>
                    </section>

                    <footer class="dlg--footer">
                        <slot name="footer"></slot>
                    </footer>
                </div>
            </Host>
        );
    }
}