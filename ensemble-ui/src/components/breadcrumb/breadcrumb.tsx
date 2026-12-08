import { navigationAction, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { BreadcrumbData } from 'packages/core/utils/helpers/types';

/** Displays a path of navigation items and reports item selection. */
@Component({
    tag: 'eui-breadcrumb',
    styleUrl: "./breadcrumb.scss",
    shadow: false,
})
export class EUIBreadcrumb {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Ordered breadcrumb entries with id, title and optional icon/action. */
    @Prop() data?: BreadcrumbData[] = undefined;

    /** Activated breadcrumb record, emitted after its optional action callback returns. */
    @Event() itemClick?: EventEmitter<BreadcrumbData>;

    itemClicked = (data: BreadcrumbData) => {
        if (!this.items().includes(data)) return;
        if (typeof data.action === 'function') data.action();

        this.itemClick?.emit(data)
    }

    private items(): BreadcrumbData[] {
        return Array.isArray(this.data) ? this.data.filter(item => item && typeof item === 'object' && !Array.isArray(item)) : [];
    }

    render() {
        const items = this.items();
        if (!items.length) return null;

        const attrs = getNativeAttributes(this.hostEl.attributes, ['attribute', 'data', 'itemClick']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    role="navigation" aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Breadcrumb', 'مسیر راهنما')}

                    class={{
                        brd: true
                    }}
                >
                    {items.map((item, i) => {
                        const title = typeof item.title === 'string' ? item.title : navigationName(this.hostEl, 'Untitled item', 'مورد بدون عنوان');
                        return (<div class="brd--item" {...navigationAction(() => this.itemClicked(item), title)} aria-current={i === items.length - 1 ? "page" : undefined} onClick={() => this.itemClicked(item)}>
                            {typeof item.icon === 'string' && item.icon && (<div class="icon"><eui-icon name={item.icon} type="micro" class="hydrated" /></div>)}
                            <div class="brd--title">{title}</div>
                            {i + 1 != items.length && (<div class="icon"><eui-icon name="chevron-right" type="micro" class="hydrated" /></div>)}
                        </div>)
                    })}
                </div>
            </Host>
        );
    }
}