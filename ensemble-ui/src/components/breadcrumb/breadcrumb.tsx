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
        if (data.action)
            data.action();

        this.itemClick?.emit(data)
    }

    render() {
        if (!this.data) return (<></>);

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
                    {this.data.map((item, i) => {
                        return (<div class="brd--item" {...navigationAction(() => this.itemClicked(item), item.title)} aria-current={i === this.data!.length - 1 ? "page" : undefined} onClick={() => this.itemClicked(item)}>
                            {item.icon && (<div class="icon"><eui-icon name={item.icon} type="micro" class="hydrated" /></div>)}
                            <div class="brd--title">{item.title}</div>
                            {i + 1 != (this.data?.length ?? 0) && (<div class="icon"><eui-icon name="chevron-right" type="micro" class="hydrated" /></div>)}
                        </div>)
                    })}
                </div>
            </Host>
        );
    }
}