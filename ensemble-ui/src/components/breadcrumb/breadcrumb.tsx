import { navigationAction, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, Prop, h, Host, Element, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { BreadcrumbData } from 'packages/core/utils/helpers/types';

@Component({
    tag: 'eui-breadcrumb',
    styleUrl: "./breadcrumb.scss",
    shadow: false,
})
export class EUIBreadcrumb {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() data?: BreadcrumbData[] = undefined;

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