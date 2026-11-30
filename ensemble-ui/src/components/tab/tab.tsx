import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, Event, EventEmitter, Watch } from '@stencil/core';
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
    /** Allow reading without user modification. */
    @Prop() readonly: boolean = false;

    private get interactionDisabled() {
        return this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
    }

    private get interactionReadonly() {
        return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
    }

    private get interactionLocked() {
        return this.interactionDisabled || this.interactionReadonly;
    }
    @Prop() disabled: boolean = false;
    @Prop() collapse: boolean = false;
    @Prop() data: TabData[] = [];
    /** @deprecated Use value for the selected tab index. */
    @Prop({ attribute: "selectedTab" }) selectedTab: number = 0;
    /** Zero-based selected tab index. Uses legacy mutable behavior in v0.0.18. */
    @Prop({ mutable: true }) value?: number;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;

    @State() currentTab: number = 0;

    @Event() itemSelected?: EventEmitter<any>;
    /** User-originated change to the domain value. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    private changeSelected = (i: number) => {
        if (this.interactionLocked) return;
        const changed = this.currentTab !== i;
        if (!this.controlled) {
            if (this.value !== undefined) this.value = i;
            this.currentTab = i;
        }
        this.itemSelected?.emit(i);
        if (changed) this.valueChange?.emit(i);
    }

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
        this.currentTab = this.value ?? this.selectedTab;
    }

    @Watch('value')
    protected valueChanged() {
        this.currentTab = this.value ?? this.selectedTab;
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'disabled', 'collapse', 'data', 'selectedTab', 'value', 'valueMode', 'defaultValue', 'valueChange']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
                    data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                    data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        tb: true,
                        [`tb--disabled`]: this.interactionDisabled,
                        [`tb--collapse`]: this.collapse,
                    }}
                >
                    {this.data && this.data.map((item, i) => {

                        const selected = i == this.currentTab;
                        const title = item.title ?? item.Title;
                        const icon = item.icon ?? item.Icon;

                        return (
                            <div class={classNames("tab-item", selected && "selected-tab")} onClick={() => { this.changeSelected(i) }}>
                                {icon && (<div class="icon"><eui-icon name={icon} type="outline" class="hydrated" /></div>)}
                                {title && <div class="title">{title}</div>}
                                {item.badgeCounter && (<div class="badge"><eui-badge type="number" color={selected ? "success" : "pending"}>{item.badgeCounter}</eui-badge></div>)}
                            </div>
                        )
                    })}
                </div>
            </Host>
        );
    }
}