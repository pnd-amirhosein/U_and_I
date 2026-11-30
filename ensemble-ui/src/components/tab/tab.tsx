import { Component, Prop, h, Host, Element, State, Event, EventEmitter } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import { TabData } from 'packages/core/utils/helpers/types';

@Component({
    tag: 'eui-tab',
    styleUrl: "./tab.scss",
    shadow: false,
})
export class EUITab {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() disabled: boolean = false;
    @Prop() collapse: boolean = false;
    @Prop() data: TabData[] = [];
    @Prop({ attribute: "selectedTab" }) selectedTab: number = 0;

    @State() currentTab: number = 0;

    @Event() itemSelected?: EventEmitter<any>;

    private changeSelected = (i: number) => {
        if (this.disabled) return;
        this.currentTab = i;
        this.itemSelected?.emit(this.currentTab);
    }

    componentWillLoad() {
        this.currentTab = this.selectedTab
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'collapse', 'data', 'selectedTab']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        tb: true,
                        [`tb--disabled`]: this.disabled,
                        [`tb--collapse`]: this.collapse,
                    }}
                >
                    {this.data && this.data.map((item, i) => {

                        const selected = i == this.currentTab;

                        return (
                            <div class={classNames("tab-item", selected && "selected-tab")} onClick={() => { this.changeSelected(i) }}>
                                {item.Icon && (<div class="icon"><eui-icon name={item.Icon} type="outline" class="hydrated" /></div>)}
                                {item.Title && <div class="title">{item.Title}</div>}
                                {item.badgeCounter && (<div class="badge"><eui-badge type="number" color={selected ? "success" : "pending"}>{item.badgeCounter}</eui-badge></div>)}
                            </div>
                        )
                    })}
                </div>
            </Host>
        );
    }
}