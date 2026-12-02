import { navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, Listen } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';

@Component({
    tag: 'eui-side-nav',
    styleUrl: "./side-nav.scss",
    shadow: false,
})
export class EUISidenav {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() size: "full" | "compact" = "full"
    @Prop() mode: "middle" | "start" = "middle"
    @Prop() direction: "rtl" | "ltr" = "ltr";

    componentDidLoad() {
        this.measureRail();
    }

    componentDidUpdate() {
        this.measureRail();
    }

    @Listen('resize', { target: 'window' })
    onViewportResize() { this.measureRail(); }

    @Listen('eui:theme-change', { target: 'document' })
    onThemeChange() { this.measureRail(); }

    @Listen('pointerenter')
    onRailEnter() { this.updateAvailableWidth(); }

    @Listen('focusin')
    onRailFocus() { this.updateAvailableWidth(); }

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
        nav.style.setProperty('--snv-available-width', `${Math.max(0, Math.min(viewport, available))}px`);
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
                contentWidth = Math.max(contentWidth, group.getBoundingClientRect().width);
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

        const attrs = getNativeAttributes(this.hostEl.attributes, ['size', 'mode', 'direction']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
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