import { navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

/**
 * Organizes navigation content into top, middle and bottom regions.
 *
 * @slot top - Top navigation region; use the documented item and text classes for the rail layout.
 * @slot middle - Middle navigation region; use the documented item and text classes for the rail layout.
 * @slot bottom - Bottom navigation region; use the documented item and text classes for the rail layout.
 */
@Component({
    tag: 'eui-side-nav',
    styleUrl: "./side-nav.scss",
    shadow: false,
})
export class EUISidenav {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Full-height navigation or compact floating navigation layout. */
    @Prop() size: "full" | "compact" = "full"
    /** Start alignment or the default middle layout for navigation regions. */
    @Prop() mode: "middle" | "start" = "middle"
    /** Left-to-right or right-to-left navigation direction. */
    @Prop() direction: "rtl" | "ltr" = "ltr";

    private contentObserver?: MutationObserver;

    connectedCallback() {
        this.observeContent();
        if (this.hostEl.querySelector(':scope > .snv')) this.measureRail();
    }

    disconnectedCallback() {
        this.contentObserver?.disconnect();
        this.contentObserver = undefined;
    }

    componentDidLoad() {
        this.observeContent();
        this.measureRail();
    }

    private observeContent() {
        const Observer = this.hostEl.ownerDocument?.defaultView?.MutationObserver;
        if (!Observer || this.contentObserver) return;
        const observer = new Observer(() => {
            if (this.contentObserver === observer && this.hostEl.isConnected) this.measureRail();
        });
        this.contentObserver = observer;
        // Do not observe attributes: our own measurement writes inline styles.
        this.contentObserver.observe(this.hostEl, { childList: true, subtree: true, characterData: true });
    }

    componentDidUpdate() {
        this.measureRail();
    }

    @Listen('resize', { target: 'window' })
    onViewportResize() { this.measureRail(); }

    @Listen('eui:theme-change', { target: 'document' })
    onThemeChange() { this.measureRail(); }

    @Listen('pointerenter')
    onRailEnter() { this.measureRail(); }

    @Listen('focusin')
    onRailFocus() { this.measureRail(); }

    private measureRail() {
        // Measure the icon rail, not the (possibly expanded) label layout.
        const view = this.hostEl.ownerDocument.defaultView;
        if (!view) return;
        const items = Array.from(this.hostEl.querySelectorAll<HTMLElement>('.item'))
            .filter(item => item.closest('eui-side-nav') === this.hostEl);
        let width = 0;
        for (const item of items) {
            const icon = item.querySelector('eui-icon');
            if (!icon) continue;
            const iconWidth = icon.getBoundingClientRect().width;
            if (!Number.isFinite(iconWidth) || iconWidth <= 0) continue;
            const style = view.getComputedStyle(item);
            const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
            width = Math.max(width, iconWidth + padding);
        }
        if (width > 0) {
            const next = `calc(${width}px + var(--space-2xl))`;
            if (this.hostEl.style.getPropertyValue('--snv-rail-width') !== next) {
                this.hostEl.style.setProperty('--snv-rail-width', next);
            }
        } else {
            this.hostEl.style.removeProperty('--snv-rail-width');
        }
        this.updateAvailableWidth();
    }

    private updateAvailableWidth = () => {
        const nav = this.hostEl.querySelector<HTMLElement>(':scope > .snv');
        if (!nav) return;
        const viewport = this.hostEl.ownerDocument.documentElement.clientWidth;
        const rect = nav.getBoundingClientRect();
        const available = this.direction === 'rtl' ? rect.right : viewport - rect.left;
        // Use the physical anchor, not the current expanded width.
        if (Number.isFinite(viewport) && viewport > 0 && Number.isFinite(available)) {
            nav.style.setProperty('--snv-available-width', `${Math.max(0, Math.min(viewport, available))}px`);
        } else {
            nav.style.removeProperty('--snv-available-width');
        }
        this.measureExpandedWidth(nav);
    };

    private measureExpandedWidth(nav: HTMLElement) {
        const view = nav.ownerDocument.defaultView;
        if (!view) return;
        let contentWidth = 0;
        // Measure the actual slotted groups at their intrinsic width without
        // resizing the animated panel itself. Restore consumer inline styles.
        for (const group of Array.from(nav.children) as HTMLElement[]) {
            if (!group.matches('.snv--top, .snv--middle, .snv--bottom')) continue;
            const properties = ['width', 'max-width'];
            const previous = properties.map(property => [property, group.style.getPropertyValue(property), group.style.getPropertyPriority(property)] as const);
            try {
                group.style.setProperty('width', 'max-content');
                group.style.setProperty('max-width', 'none');
                const width = group.getBoundingClientRect().width;
                if (Number.isFinite(width) && width > 0) contentWidth = Math.max(contentWidth, width);
            } finally {
                for (const [property, value, priority] of previous) {
                    if (value) group.style.setProperty(property, value, priority);
                    else group.style.removeProperty(property);
                }
            }
        }
        const style = view.getComputedStyle(nav);
        const edges = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]
            .reduce((sum, value) => sum + (parseFloat(value) || 0), 0);
        nav.style.setProperty('--snv-panel-edges', `${edges}px`);
        if (contentWidth > 0) {
            nav.style.setProperty('--snv-expanded-width', `${Math.ceil(contentWidth + edges)}px`);
        } else {
            nav.style.removeProperty('--snv-expanded-width');
        }
    }

    render() {

        // Host styles (including the measured rail-width variable) belong to
        // the host. A raw CSS declaration string must never reach Stencil's
        // style-object diff as an attribute spread on the inner panel.
        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'mode', 'direction', 'style']);
        const { style: explicitStyle, ...nativeAttrs } = this.nativeAttrs ?? {};
        const panelStyle = typeof explicitStyle === 'string' ? parseStyleString(explicitStyle) : explicitStyle;

        return (
            <Host>
                <div
                    {...attrs} {...nativeAttrs}
                    style={panelStyle ?? parseStyleString(this.styleValue)}
                    role={this.nativeAttrs?.role ?? attrs.role ?? "navigation"}
                    aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Side navigation', 'ناوبری جانبی')}
                    class={{
                        snv: true,
                        [`snv--${this.size}`]: true,
                        [`snv--${this.direction}`]: true,
                        [`snv--${this.mode}`]: true,
                    }}
                >
                    <span class="snv--top">
                        <slot name='top' />
                    </span>

                    <span class="snv--middle">
                        <slot name='middle' />
                    </span>

                    <span class="snv--bottom">
                        <slot name='bottom' />
                    </span>

                </div>
            </Host>
        );
    }
}