import { NavigationFocusRecovery, NavigationCells, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, State, Event, EventEmitter, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import { TabData } from 'packages/core/utils/helpers/types';

/** Displays tab choices and reports the selected tab. */
@Component({
    tag: 'eui-tab',
    styleUrl: "./tab.scss",
    shadow: false,
})
export class EUITab {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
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
    /** Prevents user activation and value changes; external property writes remain available. */
    @Prop() disabled: boolean = false;
    /** Collapses the titles of unselected tabs. */
    @Prop() collapse: boolean = false;
    /** Tab descriptors with title, optional icon and badgeCounter; legacy Title and Icon names are also accepted. */
    @Prop() data: TabData[] = [];
    /**
     * Legacy zero-based tab index; the canonical value takes precedence when supplied.
     * @deprecated Use value for the selected tab index.
     */
    @Prop({ attribute: "selectedTab" }) selectedTab: number = 0;
    /** Zero-based selected tab index. Uses legacy mutable behavior in v0.0.18. */
    @Prop({ mutable: true }) value?: number;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;
    private navigation = new NavigationCells();
    private renderedData?: TabData[];
    private renderedItems: { item: TabData; index: number }[] = [];
    private dataRevision = 0;

    private tabs() {
        return Array.isArray(this.data) ? this.data.flatMap((item, index) =>
            item && typeof item === 'object' && !Array.isArray(item) ? [{ item, index }] : []) : [];
    }

    @State() currentTab: number = 0;

    /** Legacy tab activation carrying a zero-based index; precedes valueChange when the selected index differs. */
    @Event() itemSelected?: EventEmitter<any>;
    /** Canonical notification carrying the proposed zero-based tab index when it differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    private changeSelected = (i: number) => {
        if (this.interactionLocked || !Number.isSafeInteger(i) || !this.tabs().some(tab => tab.index === i)) return;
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

    @Watch('selectedTab')
    protected legacySelectionChanged() {
        if (this.value === undefined) this.currentTab = this.selectedTab;
    }

    private focusRecovery = new NavigationFocusRecovery();

    componentWillRender() { this.focusRecovery.capture(this.hostEl, '[role="tab"]'); }
    componentDidRender() { this.focusRecovery.restore(this.hostEl, '[role="tab"][tabindex="0"]'); }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['disabled', 'readonly', 'disabled', 'collapse', 'data', 'selectedTab', 'value', 'valueMode', 'defaultValue', 'valueChange']);

        const tabs = this.tabs();
        if (this.renderedData !== this.data || tabs.length !== this.renderedItems.length || tabs.some((tab, i) => tab.item !== this.renderedItems[i].item || tab.index !== this.renderedItems[i].index)) {
            this.dataRevision++;
            this.renderedData = this.data;
            this.renderedItems = tabs;
        }
        const preferred = tabs.findIndex(tab => tab.index === this.currentTab);
        this.navigation.start(`${this.currentTab}:${this.dataRevision}`, preferred, tabs.length);
        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
                    role="tablist" aria-orientation="horizontal"
                    aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Tabs', 'زبانه‌ها')}
                    data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                    data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                    class={{
                        tb: true,
                        [`tb--disabled`]: this.interactionDisabled,
                        [`tb--collapse`]: this.collapse,
                    }}
                >
                    {tabs.map(({ item, index: i }, position) => {

                        const selected = i === this.currentTab;
                        const rawTitle = item.title ?? item.Title;
                        const title = typeof rawTitle === 'string' ? rawTitle : undefined;
                        const rawIcon = item.icon ?? item.Icon;
                        const icon = typeof rawIcon === 'string' ? rawIcon : undefined;
                        const badge = typeof item.badgeCounter === 'string' || typeof item.badgeCounter === 'number' ? item.badgeCounter : undefined;
                        const activate = () => { if (this.data?.[i] === item) this.changeSelected(i); };
                        const label = [title || icon || `${i + 1}`, badge].filter(Boolean).join(', ');

                        return (
                            <div key={i} class={classNames("tab-item", selected && "selected-tab")}
                                {...this.navigation.attributes(position, 1, activate, label, !this.interactionDisabled, 'tab')}
                                role="tab" aria-label={label} aria-selected={String(selected)} aria-disabled={this.interactionLocked ? 'true' : undefined}
                                {...(this.interactionDisabled ? { tabindex: -1 } : {})}
                                onClick={activate}>
                                {icon && (<div class="icon"><eui-icon name={icon} type="outline" class="hydrated" /></div>)}
                                {title && <div class="title">{title}</div>}
                                {badge && (<div class="badge"><eui-badge type="number" color={selected ? "success" : "pending"}>{badge}</eui-badge></div>)}
                            </div>
                        )
                    })}
                </div>
            </Host>
        );
    }
}