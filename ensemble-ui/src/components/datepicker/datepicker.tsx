import { syncCompoundForm, withoutFormAttributes } from 'packages/core/utils/helpers/nativeForms';
import { navigationAction, navigationName, plainKey } from 'packages/core/utils/helpers/navigationAccessibility';
import { accessibleId, withoutId } from 'packages/core/utils/helpers/accessibility';
import { focusNativeControl, nativeFlag, withoutInteractionFlags } from 'packages/core/utils/helpers/interaction';
import { AttachInternals, Method, Component, h, State, Element, Listen, Prop, EventEmitter, Event, Watch } from '@stencil/core';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { isEventInside, internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { positionInputOverlay } from 'packages/core/utils/helpers/floatingOverlay';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { DatepickerViewEnum } from 'packages/core/utils/helpers/enums';
import { monthNumberToText, civilDate, validDate, validCalendarMonth } from 'packages/core/utils/helpers/date/calendar.utils';

/** Selects a date through an editor and calendar popup. */
@Component({
    tag: 'eui-datepicker',
    styleUrl: './datepicker.scss',
    shadow: false,
    formAssociated: true,
})
export class EUIDatepicker {
    @Element() hostEl!: HTMLElement;
    /** Native form ownership; the editor itself never submits a query. */
    @Prop({ reflect: true }) name?: string;
    /** ID of the associated native form, allowing association outside the form element. */
    @Prop({ reflect: true }) form?: string;
    /** Enables the component’s native required-value constraint; the accepted domain value determines validity. */
    @Prop({ reflect: true }) required: boolean = false;
    @AttachInternals() formInternals!: ElementInternals;
    @State() private formDisabled = false;
    private formInitial: unknown;
    private formReady = false;


    @Watch('name')
    @Watch('form')
    @Watch('required')
    @Watch('nativeAttrs')
    @Watch('disabled')
    @Watch('readonly')
    private syncFormValue() {
        syncCompoundForm(this.formInternals, this.hostEl, this.nativeAttrs, this.dateCleared ? null : this.currentDate,
            this.required || nativeFlag(this.nativeAttrs, 'required'), this.interactionDisabled,
            this.interactionReadonly, false, this.hostEl.querySelector?.<HTMLElement>('eui-input input'), this.name, this.form);
    }

    formDisabledCallback(disabled: boolean) {
        this.formDisabled = disabled;
        if (disabled) this.interactionChanged();
        this.syncFormValue();
    }

    formResetCallback() {
        if (!this.formReady) return;
        this.syncSelection(this.controlled ? this.value : this.formInitial as Date | null);
        this.cleanupDatepicker();
        this.suggestions = [];
        this.syncFormValue();
    }


    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Prevent user interaction. */
    @Prop() disabled: boolean = false;
    /** Allow reading without user modification. */
    @Prop() readonly: boolean = false;
    /** Pending work; does not lock the control. */
    @Prop() loading: boolean = false;

    private get interactionDisabled() {
        return this.formDisabled || this.disabled || nativeFlag(this.nativeAttrs, 'disabled');
    }

    private get interactionReadonly() {
        return this.readonly || nativeFlag(this.nativeAttrs, 'readonly');
    }

    private get interactionLocked() {
        return this.interactionDisabled || this.interactionReadonly;
    }
    /** Legacy display-field property retained for compatibility; managed date labels are derived from Dates. */
    @Prop({ attribute: "displayField" }) displayField?: string;
    /** Hint displayed when the text editor is empty; not a replacement for an accessible label. */
    @Prop() placeholder: string = '';
    /** Legacy mutable suggestions collection; cleared by Datepicker interactions rather than used as the calendar’s option source. */
    @Prop() suggestions: any[] = [];
    /** Legacy string property retained for compatibility; it does not initialize a managed Date selection. Use defaultSelection. */
    @Prop({ attribute: "defaultValue" }) defaultValue: string = ''
    /** Hides the editor’s clear action without changing its accepted value. */
    @Prop({ attribute: "noClearButton" }) noClearButton: boolean = false;
    /** Legacy navigation and selection date; updates apply when managed selection is not enabled. */
    @Prop() date: Date = new Date();
    /** Accepted selected Date or null. A defined initial value enables controlled ownership; invalid dates are treated as empty. */
    @Prop() value?: Date | null;
    /** Initial selected Date or null in uncontrolled managed selection mode. */
    @Prop() defaultSelection?: Date | null;
    private controlled = false;
    private managedSelection = false;

    /** Legacy selection notification carrying a Date copy; emitted on date selection before any valueChange. Clearing uses valueChange instead. */
    @Event() dateChanged?: EventEmitter<Date>;
    /** Canonical notification carrying a proposed Date or null on clear when the accepted selection differs. Controlled ownership makes this a request rather than an automatic model write. */
    @Event({ bubbles: true, composed: true, cancelable: false })
    valueChange?: EventEmitter<Date | null>;

    @State() currentDate: Date = new Date();
    @State() private dateCleared = false;
    @State() currentViewMode: DatepickerViewEnum = DatepickerViewEnum.day;
    @State() currentDecade: [number, number] = [1900, 1909]
    @State() currentMonth?: number
    @State() currentYear?: number

    private datepickerClicked = false;
    private isOpen = false;
    @State() private popupExpanded = false;
    // The retained menu is inert from its first render until positioning succeeds.
    @State() private popupPositioned = false;
    private keyboardOpen = false;
    private returnTarget?: HTMLElement;
    private focusView = false;
    private readonly positionScope = new CleanupScope();
    private readonly popupScope = new CleanupScope();
    private popupParent: Node | null = null;
    private popupNextSibling: Node | null = null;
    public inputEl?: HTMLElement;
    private datepickerEl: HTMLElement | null = null;

    @Watch('defaultValue')
    defaultValueChanged(newValue: string) {
        if (newValue !== undefined) {
            // this.value = newValue;
        }
    }

    // make openCloseDatepicker an arrow so `this` is preserved
    private openCloseDatepicker = (forceClose?: boolean) => {
        if (this.interactionLocked && !forceClose) return;
        if (forceClose) this.isOpen = true;
        if (!this.isOpen) {
            this.suggestions = [];
            this.renderDatepicker();
            this.isOpen = this.datepickerEl !== null;
        } else {
            this.suggestions = []
            this.cleanupDatepicker()
            this.isOpen = false
        }

    }
    private clear(closeOnly = false) {
        if (this.interactionLocked) return;
        const changed = !this.dateCleared;
        if (!this.controlled) this.dateCleared = true;
        this.syncFormValue();
        if (closeOnly || this.managedSelection) this.syncInputDisplay();
        this.suggestions = [];
        if (closeOnly || this.managedSelection) this.cleanupDatepicker();
        else this.openCloseDatepicker();
        if (changed) this.valueChange?.emit(null);

    }

    private renderDatepicker() {
        if (this.interactionLocked) return;

        const popup = this.hostEl.querySelector<HTMLElement>('.eui-datepicker-menu');
        const trigger = this.hostEl.querySelector<HTMLElement>('eui-input input');
        if (!this.hostEl.isConnected || !popup || !trigger) { this.keyboardOpen = false; return; }

        this.datepickerEl = popup;
        this.popupExpanded = true;
        this.popupPositioned = false;
        const focused = popup.ownerDocument?.activeElement as HTMLElement | null;
        this.returnTarget = focused && this.hostEl.contains?.(focused) ? focused : trigger;
        this.popupParent = popup.parentNode;
        this.popupNextSibling = popup.nextSibling;
        // Reset visibility before moving the retained popup, including on reopen.
        popup.inert = true;
        popup.style.visibility = 'hidden';
        document.body.appendChild(popup);
        const signal = this.popupScope.reset();
        popup.addEventListener('mousedown', () => {
            this.datepickerClicked = true;
        }, { signal });
        popup.addEventListener('keydown', this.popupKey, { signal });
        popup.addEventListener('focusout', event => {
            const next = event.relatedTarget as Node | null;
            if (next && !popup.contains(next) && !this.hostEl.contains(next)) this.cleanupDatepicker();
        }, { signal });
        popup.style.display = 'block';
        this.inputEl = trigger;

        const transfer = this.keyboardOpen;
        this.keyboardOpen = false;
        positionInputOverlay(this.positionScope, trigger, popup, () => {
            if (this.datepickerEl !== popup) return;
            popup.inert = false;
            this.popupPositioned = true;
            if (transfer) this.focusPopupDate(popup);
        });
    }

    private focusPopupDate(popup: HTMLElement) {
        if (this.datepickerEl !== popup || this.interactionLocked ||
            popup.ownerDocument.activeElement !== this.returnTarget) return;
        (popup.querySelector<HTMLElement>('[data-eui-nav-cell][aria-pressed="true"]') ??
            popup.querySelector<HTMLElement>('[data-eui-nav-cell][tabindex="0"]') ??
            popup.querySelector<HTMLElement>('.central-value'))?.focus();
    }

    private cleanupDatepicker(restoreFocus = false) {
        const popup = this.datepickerEl;
        const active = popup?.ownerDocument?.activeElement;
        const restore = restoreFocus && !!active && !!popup?.contains(active);
        const target = this.returnTarget;
        this.popupExpanded = false;
        this.popupPositioned = false;
        this.keyboardOpen = false;
        this.focusView = false;
        this.returnTarget = undefined;
        this.positionScope.clear();
        this.popupScope.clear();
        this.isOpen = false;
        this.datepickerClicked = false;
        if (this.datepickerEl) {
            this.datepickerEl.inert = true;
            this.datepickerEl.style.visibility = 'hidden';
            this.datepickerEl.style.display = 'none';
            if (this.popupParent) {
                const next = this.popupNextSibling?.parentNode === this.popupParent
                    ? this.popupNextSibling : null;
                this.popupParent.insertBefore(this.datepickerEl, next);
            } else {
                this.datepickerEl.remove();
            }
        }
        this.datepickerEl = null;
        this.popupParent = null;
        this.popupNextSibling = null;
        if (restore && !this.interactionDisabled) {
            if (target?.isConnected) target.focus();
            else void this.setFocus();
        }
    }

    private popupKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && plainKey(event)) {
            event.preventDefault(); event.stopPropagation();
            this.cleanupDatepicker(true);
        } else if (event.key === 'Tab' && !event.defaultPrevented) {
            const stops = Array.from(this.datepickerEl?.querySelectorAll<HTMLElement>('[tabindex="0"]') ?? []);
            const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
            if (!edge || event.target === edge) this.cleanupDatepicker(true);
        }
    };

    private keyboardToggle = () => {
        if (this.interactionLocked) return;
        if (this.datepickerEl) this.cleanupDatepicker(true);
        else { this.keyboardOpen = true; this.openCloseDatepicker(); }
    };

    @Listen('keydown')
    onFieldKey(event: KeyboardEvent) {
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === 'ArrowDown' && event.altKey && !this.interactionLocked) {
            event.preventDefault();
            if (!this.datepickerEl) this.keyboardToggle();
        } else if (event.key === 'Escape' && !event.altKey && this.datepickerEl) {
            event.preventDefault(); event.stopPropagation(); this.cleanupDatepicker(true);
        }
    }

    componentDidRender() {
        this.syncFormValue();
        if (!this.focusView || !this.datepickerEl) return;
        this.focusView = false;
        this.datepickerEl.querySelector<HTMLElement>('.central-value')?.focus();
    }

    private prepareViewFocus() {
        const active = this.datepickerEl?.ownerDocument?.activeElement;
        this.focusView = !!active && !!this.datepickerEl?.contains(active);
    }

    @Watch('disabled')
    @Watch('readonly')
    @Watch('nativeAttrs')
    protected interactionChanged() {
        if (!this.interactionLocked) return;
        this.cleanupDatepicker();
        this.suggestions = [];
        this.syncInputDisplay();
    }

    disconnectedCallback() {
        this.cleanupDatepicker();
        this.inputEl = undefined;
    }

    private handleBlur(event?: FocusEvent | CustomEvent<FocusEvent>) {
        const next = event && ('relatedTarget' in event ? event.relatedTarget : event.detail?.relatedTarget) as Node | null | undefined;
        if (next && (this.datepickerEl?.contains(next) || this.hostEl.contains(next))) { this.datepickerClicked = false; return; }
        if (this.datepickerClicked && !next) {
            this.datepickerClicked = false;
            return;
        }
        this.cleanupDatepicker();
    }

    @Listen('click', { target: 'document', capture: true })
    handleOutsideClick(ev: Event) {
        if (isEventInside(ev, this.hostEl, this.datepickerEl)) {
            return;
        }
        this.openCloseDatepicker(true);
    }

    @Listen('clear')
    handleClear() {
        this.clear();
    }

    @Watch('value')
    protected selectionChanged() {
        if (this.controlled) this.syncSelection(this.value);
    }

    @Watch('date')
    protected legacyDateChanged() {
        const date = validDate(this.date);
        if (!this.managedSelection && date) this.syncSelection(date);
    }

    private syncInputDisplay() {
        const input = this.hostEl.querySelector('eui-input');
        if (input) input.value = this.dateCleared ? '' : this.currentDate.toDateString();
    }

    private syncSelection(value: Date | null | undefined) {
        this.dateCleared = !(value instanceof Date && Number.isFinite(value.getTime()));
        if (!this.dateCleared && value) {
            this.currentDate = new Date(value.getTime());
            this.currentMonth = value.getMonth();
            this.currentYear = value.getFullYear();
            const decade = Math.floor(value.getFullYear() / 10) * 10;
            this.currentDecade = [decade, decade + 9];
        }
        this.syncInputDisplay();
        this.syncFormValue();
    }

    componentWillLoad() {
        if (this.defaultValue !== undefined && this.defaultValue !== '') {
            //this.value = this.defaultValue;
        }

        const startingDate = validDate(this.date) ?? new Date();
        this.currentDate = startingDate;
        this.currentMonth = startingDate.getMonth();
        this.currentYear = startingDate.getFullYear();
        const startingDecade = Math.floor(startingDate.getFullYear() / 10) * 10;
        this.currentDecade = [startingDecade, startingDecade + 9];
        this.controlled = this.value !== undefined;
        this.managedSelection = this.controlled || this.defaultSelection !== undefined;
        if (this.managedSelection) this.syncSelection(this.controlled ? this.value : this.defaultSelection);
        else this.syncSelection(startingDate);
        this.formInitial = this.dateCleared ? null : new Date(this.currentDate.getTime());
        this.formReady = true;
        this.syncFormValue();
    }

    changeDay = (e: CustomEvent<Date>) => {
        if (this.interactionLocked) return;
        if (!(e.detail instanceof Date) || !Number.isFinite(e.detail.getTime())) return;
        const next = civilDate(e.detail.getFullYear(), e.detail.getMonth(), e.detail.getDate());
        const changed = this.dateCleared || next.toDateString() !== this.currentDate.toDateString();
        if (!this.controlled) {
            if (this.managedSelection) this.syncSelection(next);
            else {
                this.currentDate = next;
                this.currentMonth = next.getMonth();
                this.currentYear = next.getFullYear();
                this.dateCleared = false;
            }
        }
        this.syncFormValue();
        const notification = new Date(next.getTime());
        this.dateChanged?.emit(new Date(next));
        if (this.managedSelection) {
            this.cleanupDatepicker(true);
            this.syncInputDisplay();
        } else this.cleanupDatepicker(true);
        if (changed) this.valueChange?.emit(notification);
    }
    changeMonth = (e: CustomEvent<Date>) => {
        const date = validDate(e.detail);
        if (this.interactionLocked || !date) return;
        this.currentMonth = date.getMonth()
        this.changeViewToDay()
    }
    changeYear = (e: CustomEvent<Date>) => {
        const date = validDate(e.detail);
        if (this.interactionLocked || !date) return;
        this.currentYear = date.getFullYear()
        this.changeViewToMonth()
    }

    changeViewToDay = () => {
        if (this.interactionLocked) return;
        this.prepareViewFocus();
        this.currentViewMode = DatepickerViewEnum.day;
    }
    changeViewToMonth = () => {
        if (this.interactionLocked) return;
        this.prepareViewFocus();
        this.currentViewMode = DatepickerViewEnum.month;
    }
    changeViewToYear = () => {
        if (this.interactionLocked) return;
        this.prepareViewFocus();
        const year = this.currentYear ?? this.currentDate.getFullYear();
        const decade = Math.floor(year / 10) * 10;
        this.currentDecade = [decade, decade + 9];
        this.currentViewMode = DatepickerViewEnum.year;
    }

    nextDecade = () => {
        if (this.interactionLocked) return;
        const year = this.currentDecade[0] + 10;
        if (validCalendarMonth(year, 0) && validCalendarMonth(year + 9, 11)) this.currentDecade = [year, year + 9];
    }
    previousDecade = () => {
        if (this.interactionLocked) return;
        const year = this.currentDecade[0] - 10;
        if (validCalendarMonth(year, 0) && validCalendarMonth(year + 9, 11)) this.currentDecade = [year, year + 9];
    }

    nextMonth = () => {
        if (this.interactionLocked) return;
        const next = civilDate(this.currentYear ?? this.currentDate.getFullYear(), (this.currentMonth ?? this.currentDate.getMonth()) + 1, 1);
        if (!validCalendarMonth(next.getFullYear(), next.getMonth())) return;
        this.currentMonth = next.getMonth(); this.currentYear = next.getFullYear();
    }
    previousMonth = () => {
        if (this.interactionLocked) return;
        const next = civilDate(this.currentYear ?? this.currentDate.getFullYear(), (this.currentMonth ?? this.currentDate.getMonth()) - 1, 1);
        if (!validCalendarMonth(next.getFullYear(), next.getMonth())) return;
        this.currentMonth = next.getMonth(); this.currentYear = next.getFullYear();
    }

    nextYear = () => {
        if (this.interactionLocked) return;
        const year = (this.currentYear ?? this.currentDate.getFullYear()) + 1;
        if (validCalendarMonth(year, this.currentMonth ?? this.currentDate.getMonth())) this.currentYear = year;
    }
    previousYear = () => {
        if (this.interactionLocked) return;
        const year = (this.currentYear ?? this.currentDate.getFullYear()) - 1;
        if (validCalendarMonth(year, this.currentMonth ?? this.currentDate.getMonth())) this.currentYear = year;
    }

    /** Focus the internal text control when enabled. */
    @Method()
    async setFocus(): Promise<void> {
        if (this.interactionDisabled) return;
        focusNativeControl(this.hostEl, this.hostEl.querySelector<HTMLInputElement>('eui-input input'));
    }

    /** Request an empty selection and close the popup. */
    @Method()
    async clearValue(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked) return;
        this.clear(true);
    }

    /** Open the popup if available; repeated calls leave an open popup unchanged. */
    @Method()
    async open(): Promise<void> {
        if (!this.hostEl.isConnected || this.interactionLocked || this.datepickerEl) return;
        this.openCloseDatepicker();
    }

    /** Close the popup and dispose its resources, even when locked. */
    @Method()
    async close(): Promise<void> {
        this.suggestions = [];
        this.cleanupDatepicker(true);
    }

    render() {

        // Grab all native attributes except props we handle
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'disabled', 'readonly', 'loading',
            'displayField',
            'placeholder',
            'suggestions',
            'defaultValue',
            'noClearButton',
            'date',
            'dateChanged',
            'value', 'defaultSelection', 'valueChange',
        ]);

        const popupId = accessibleId(this.hostEl, 'datepicker');
        const name = (en: string, fa: string) => navigationName(this.hostEl, en, fa);
        return (
            <div class="eui--datepicker"
                data-eui-disabled={this.interactionDisabled ? "true" : undefined}
                data-eui-readonly={this.interactionReadonly ? "true" : undefined}
                style={parseStyleString(this.styleValue)}
            >
                <span class="date-context-menu eui-datepicker-menu" inert={!this.popupPositioned ? true : undefined} id={popupId} lang={this.hostEl.closest?.('[lang]')?.getAttribute('lang') ?? undefined} role="dialog" aria-label={name('Choose date', 'انتخاب تاریخ')}>{
                    (() => {

                        const year = this.currentYear ?? new Date(this.currentDate).getFullYear();
                        const month = this.currentMonth ?? new Date(this.currentDate).getMonth();
                        // const day = new Date(this.currentDate).getDate();

                        switch (this.currentViewMode) {
                            case DatepickerViewEnum.year:
                                return (
                                    <div class="date-container">
                                        <div class="topbar">
                                            <eui-icon
                                                name="arrow-left"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.previousDecade, name('Previous decade', 'دهه قبل'), this.interactionLocked)} onClick={this.previousDecade}
                                            ></eui-icon>
                                            <div class="central-value" aria-live="polite" aria-atomic="true" {...navigationAction(this.changeViewToDay, `${name('Choose day', 'انتخاب روز')}: ${this.currentDecade[0]}–${this.currentDecade[1]}`, this.interactionLocked)} onClick={this.changeViewToDay}>
                                                <span class="start">{this.currentDecade[0]}</span>
                                                <span class="start">-</span>
                                                <span class="start">{this.currentDecade[1]}</span>
                                            </div>
                                            <eui-icon
                                                name="arrow-right"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.nextDecade, name('Next decade', 'دهه بعد'), this.interactionLocked)} onClick={this.nextDecade}
                                            ></eui-icon>
                                        </div>
                                        <eui-decade-card showHeader={false} startingYear={this.currentDecade[0]} selectedDate={this.currentDate} onYearClick={this.changeYear} holidayEventType="both" />
                                    </div>
                                )
                            case DatepickerViewEnum.month:
                                return (
                                    <div class="date-container">
                                        <div class="topbar">
                                            <eui-icon
                                                name="arrow-left"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.previousYear, name('Previous year', 'سال قبل'), this.interactionLocked)} onClick={this.previousYear}
                                            ></eui-icon>
                                            <div class="central-value" aria-live="polite" aria-atomic="true" {...navigationAction(this.changeViewToYear, `${name('Choose year', 'انتخاب سال')}: ${year}`, this.interactionLocked)} onClick={this.changeViewToYear}>
                                                <span class="year">{year}</span>
                                            </div>
                                            <eui-icon
                                                name="arrow-right"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.nextYear, name('Next year', 'سال بعد'), this.interactionLocked)} onClick={this.nextYear}
                                            ></eui-icon>
                                        </div>
                                        <eui-year-card showHeader={false} selectedDate={civilDate(year, month, 1)} onMonthClick={this.changeMonth} holidayEventType="both" />
                                    </div>
                                )
                            case DatepickerViewEnum.day:
                            default:
                                return (
                                    <div class="date-container">
                                        <div class="topbar">
                                            <eui-icon
                                                name="arrow-left"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.previousMonth, name('Previous month', 'ماه قبل'), this.interactionLocked)} onClick={this.previousMonth}
                                            ></eui-icon>
                                            <div class="central-value" aria-live="polite" aria-atomic="true" {...navigationAction(this.changeViewToMonth, `${name('Choose month', 'انتخاب ماه')}: ${monthNumberToText(month, 'short')} ${year}`, this.interactionLocked)} onClick={this.changeViewToMonth}>
                                                <span class="year">{year}, {monthNumberToText(month, "short")}</span>
                                            </div>
                                            <eui-icon
                                                name="arrow-right"
                                                type="mini"
                                                class="menu-opener"
                                                {...navigationAction(this.nextMonth, name('Next month', 'ماه بعد'), this.interactionLocked)} onClick={this.nextMonth}
                                            ></eui-icon>

                                        </div>
                                        <eui-month-card showHeader={false} month={month} year={+year} onDayClick={this.changeDay} holidayEventType="both"
                                            {...{ selectionControlled: true, selectedDate: this.dateCleared ? undefined : this.currentDate }} />
                                    </div>
                                )
                        }


                    })()
                }</span>
                <eui-input
                    data-eui-form-editor="true"
                    value={this.dateCleared ? '' : this.currentDate.toDateString()}
                    placeholder={this.placeholder}
                    onInput={() => { if (this.managedSelection) this.syncInputDisplay(); }}
                    onBlur={(event) => this.handleBlur(event)}
                    noClearButton={this.noClearButton}
                    {...withoutId(withoutFormAttributes(attrs))} {...withoutId(withoutFormAttributes(withoutInteractionFlags(this.nativeAttrs)))} nativeAttrs={{ id: this.nativeAttrs?.id, 'aria-keyshortcuts': 'Alt+ArrowDown' }} {...internalValueChangeListener}
                    {...{ disabled: this.interactionDisabled, readonly: this.interactionReadonly, loading: this.loading }}
                >
                    <span class="icon-end" slot="icon-end">
                        <eui-icon
                            name="calendar"
                            type="mini"
                            class="menu-opener"
                            onMouseDown={e => e.preventDefault()}
                            {...navigationAction(this.keyboardToggle, name('Open calendar', 'باز کردن تقویم'), this.interactionLocked)}
                            aria-haspopup="dialog" aria-expanded={String(this.popupExpanded)} aria-controls={this.popupExpanded ? popupId : undefined}
                            onClick={() => this.openCloseDatepicker()}
                        ></eui-icon>
                    </span>
                </eui-input>
            </div>
        );
    }
}
