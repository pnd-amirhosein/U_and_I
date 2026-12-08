import { NavigationFocusRecovery, navigationAction, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import type { ValueMode } from 'packages/core/utils/helpers/types';
import { Component, Prop, h, Host, Element, Watch, State, Event, EventEmitter } from '@stencil/core';
import { clampNumber } from 'packages/core/utils/helpers/values';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';

/** Provides page selection controls for a collection split into pages. */
@Component({
    tag: 'eui-paginator',
    styleUrl: "./paginator.scss",
    shadow: false,
})
export class EUIPaginator {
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
    /**
     * Legacy initial one-based page number; defaultValue takes precedence in uncontrolled mode.
     * @deprecated Use value for the current page.
     */
    @Prop({ attribute: "defaultCurrentPage" }) defaultCurrentPage: number = 1;
    /** One-based current page. Uses legacy mutable behavior in v0.0.18. */
    @Prop({ mutable: true }) value?: number;
    /** Explicit value ownership; fixed at initialization. */
    @Prop() valueMode?: ValueMode;
    /** Initial value for self-managed controls. */
    @Prop() defaultValue?: number;
    private controlled = false;
    /** Total page count; normalized to an integer of at least one. */
    @Prop({ attribute: "totalPages" }) totalPages: number = 1;
    /** Prevents user activation and value changes; external property writes remain available. */
    @Prop() disabled: boolean = false;

    @State() paginatorFormat: (number | string)[] = [];

    /** Legacy valid page activation, carrying a one-based page number even if already selected; precedes valueChange when the page differs. */
    @Event() currentPage?: EventEmitter<any>;
    /** Canonical notification carrying the proposed valid one-based page number when it differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<number>;

    componentWillLoad() {
        this.controlled = this.valueMode === 'controlled';
        if (!this.controlled && this.defaultValue !== undefined) this.value = this.defaultValue;
        this.paginatorFormat = this.getPagination(this.totalPages, this.value ?? this.defaultCurrentPage);
        if (this.styleValue) {
            this.hostEl.setAttribute('style', this.styleValue);
        }
    }

    private pageCount(total: number): number {
        return clampNumber(Number.isFinite(total) ? Math.trunc(total) : 1, 1, Number.MAX_SAFE_INTEGER);
    }

    private pageNumber(page: number, total: number): number {
        return clampNumber(Number.isFinite(page) ? Math.trunc(page) : 1, 1, this.pageCount(total));
    }

    getPagination(
        totalPages: number,
        defaultCurrentPage: number
    ): (number | "...")[] {

        totalPages = this.pageCount(totalPages);
        if (totalPages === 1) return [1];
        defaultCurrentPage = this.pageNumber(defaultCurrentPage, totalPages);

        const pages: (number | "...")[] = [];

        pages.push(1);

        if (defaultCurrentPage > 3) {
            pages.push("...");
        }

        const start = Math.max(2, defaultCurrentPage - 1);
        const end = Math.min(totalPages - 1, defaultCurrentPage + 1);

        for (let i = start; i <= end; i++) {
            pages.push(i);
        }

        if (defaultCurrentPage < totalPages - 2) {
            pages.push("...");
        }

        if (totalPages > 1) pages.push(totalPages);

        return pages;
    }

    @Watch('value')
    @Watch('defaultCurrentPage')
    @Watch('totalPages')
    nameOrTypeChanged() {
        this.paginatorFormat = this.getPagination(this.totalPages, this.value ?? this.defaultCurrentPage);
    }

    changePage(item: number) {
        if (this.interactionLocked || !Number.isSafeInteger(item) || item < 1 || item > this.pageCount(this.totalPages)) return;
        const changed = this.pageNumber(this.value ?? this.defaultCurrentPage, this.totalPages) !== item;
        if (!this.controlled) {
            if (this.value !== undefined) this.value = item;
            this.defaultCurrentPage = item;
            this.paginatorFormat = this.getPagination(this.totalPages, item);
        }
        this.currentPage?.emit(item);
        if (changed) this.valueChange?.emit(item);
    }

    previous(item: number) {
        const page = this.pageNumber(item, this.totalPages);
        if (page === 1) return;
        this.changePage(page - 1)
    }
    next(item: number) {
        const page = this.pageNumber(item, this.totalPages);
        if (page === this.pageCount(this.totalPages)) return;
        this.changePage(page + 1)
    }

    private focusRecovery = new NavigationFocusRecovery();

    componentWillRender() { this.focusRecovery.capture(this.hostEl, '[role="button"]'); }
    componentDidRender() { this.focusRecovery.restore(this.hostEl, '[aria-current="page"][tabindex="0"]'); }

    render() {
        const page = this.pageNumber(this.value ?? this.defaultCurrentPage, this.totalPages);
        const total = this.pageCount(this.totalPages);
        const format = this.getPagination(total, page);
        const select = (item: number) => {
            const live = this.getPagination(this.totalPages, this.value ?? this.defaultCurrentPage);
            if (live.includes(item)) this.changePage(item);
        };
        const previous = () => this.previous(this.value ?? this.defaultCurrentPage);
        const next = () => this.next(this.value ?? this.defaultCurrentPage);

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly',
            'defaultCurrentPage',
            'value', 'valueMode', 'defaultValue',
            'totalPages',
            'paginatorFormat',
            'valueChange',
        ]);

        return (
            <Host>
                {this.paginatorFormat && (
                    <div
                        style={parseStyleString(this.styleValue)}
                        {...attrs} {...withoutInteractionFlags(this.nativeAttrs)}
                        role="navigation" aria-label={this.nativeAttrs?.['aria-label'] ?? attrs['aria-label'] ?? navigationName(this.hostEl, 'Pagination', 'صفحه‌بندی')}
                        data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                        data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                        class={{
                            pg: true,
                            [`pg--disabled`]: this.interactionDisabled
                        }}
                    >
                        <div class={classNames("item previous-button", page === 1 && "disable")} {...navigationAction(previous, navigationName(this.hostEl, 'Previous page', 'صفحه قبل'), this.interactionLocked || page === 1)} onClick={previous}>
                            <eui-icon name="chevron-left" type="mini" />
                        </div>

                        {format.map((item, index) => (
                            <div key={typeof item === 'number' ? `page-${item}` : `separator-${index}`} class={item === "..." ? "item separator" : `item number ${item === page ? "active" : ""}`}
                                {...(typeof item === 'number' ? navigationAction(() => select(item), `${navigationName(this.hostEl, 'Page', 'صفحه')} ${item}`, this.interactionLocked, !this.interactionDisabled) : { 'aria-hidden': 'true' })}
                                aria-current={item === page ? 'page' : undefined}
                                onClick={typeof item === "number" ? () => select(item) : undefined}>
                                {item === "..." ?
                                    <span class="separator-box"><span></span><span></span><span></span></span>
                                    :
                                    <span>{item}</span>
                                }
                            </div>
                        ))}

                        <div class={classNames("item next-button", page === total && "disable")} {...navigationAction(next, navigationName(this.hostEl, 'Next page', 'صفحه بعد'), this.interactionLocked || page === total)} onClick={next}>
                            <eui-icon name="chevron-right" type="mini" />
                        </div>
                    </div>
                )}
            </Host>
        );
    }
}