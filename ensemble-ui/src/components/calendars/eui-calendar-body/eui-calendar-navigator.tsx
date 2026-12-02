import { navigationAction, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, EventEmitter, Prop, h, Event, Element, State, Host, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { CalendarViewEnum } from 'packages/core/utils/helpers/enums'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { monthNumberToText, daysInMonth, weeksInMonth, getWeekOfMonth } from 'packages/core/utils/helpers/date/calendar.utils'
import { NavigatorInfo } from 'packages/core/utils/helpers/types';

@Component({
    tag: 'eui-calendar-navigator',
    styleUrl: "../calendars.scss",
    shadow: false,
})
export class EUICalendarNavigator {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "selectedDate" }) selectedDate: Date = new Date();
    @Prop() interactive: boolean = true;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;

    @Event() dateChange?: EventEmitter<Date>;

    @State() currentDate: Date = new Date();
    @State() currentValue: number = 0;

    componentWillLoad() {
        this.currentDate = new Date(this.selectedDate) ?? new Date();
    }

    @Watch('selectedDate')
    protected syncSelectedDate() {
        const date = this.selectedDate && new Date(this.selectedDate);
        if (date && Number.isFinite(+date)) this.currentDate = date;
    }

    next = (current: number) => {
        if (!this.interactive) return;
        this.currentDate = this.createNewDate(current + 1)
        this.dateChange?.emit(this.currentDate);
    }

    prev = (current: number) => {
        if (!this.interactive) return;
        this.currentDate = this.createNewDate(current - 1)
        this.dateChange?.emit(this.currentDate);
    }

    createNewDate = (value: number): Date => {

        const base = new Date(this.currentDate);

        switch (this.calendarViewMode) {

            case CalendarViewEnum.year: {
                const day = base.getDate();
                base.setDate(1);
                base.setFullYear(value);
                base.setDate(Math.min(day, daysInMonth(base)));
                return base;
            }

            case CalendarViewEnum.month: {
                const day = base.getDate();
                base.setDate(1);
                base.setMonth(value);
                base.setDate(Math.min(day, daysInMonth(base)));
                return base;
            }

            case CalendarViewEnum.day: {
                base.setDate(value);
                return base;
            }

            case CalendarViewEnum.week: {

                // Move between actual Sunday-to-Saturday weeks, including
                // month/year boundaries. Keep the first in-month day as the
                // anchor for a row shared by two months.
                const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() - base.getDay() + value * 7);
                const monthStart = new Date(base.getFullYear(), base.getMonth(), 1);
                const weekEnd = new Date(target.getFullYear(), target.getMonth(), target.getDate() + 6);
                if (target < monthStart && weekEnd >= monthStart) return monthStart;
                return target;
            }
        }
    };

    getNavigatorInfo = (date: Date): NavigatorInfo => {

        switch (this.calendarViewMode) {

            case CalendarViewEnum.day:

                return {
                    min: 1,
                    max: daysInMonth(date),
                    value: this.currentDate.getDate(),
                    text: this.currentDate.getDate().toString()
                };

            case CalendarViewEnum.week:

                return {
                    min: 1,
                    max: weeksInMonth(date),
                    value: getWeekOfMonth(this.currentDate),
                    text: `${getWeekOfMonth(this.currentDate)}`
                };

            case CalendarViewEnum.month:

                return {
                    min: 0,
                    max: 11,
                    value: this.currentDate.getMonth(),
                    text: monthNumberToText(this.currentDate.getMonth(), "short")
                };

            case CalendarViewEnum.year:

                return {
                    min: Number.MIN_SAFE_INTEGER,
                    max: Number.MAX_SAFE_INTEGER,
                    value: this.currentDate.getFullYear(),
                    text: this.currentDate.getFullYear().toString()
                };
        }
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'selectedDate',
            'interactive',
            'calendarViewMode',
            'dateChange',
        ]);

        const MinMaxValue: NavigatorInfo = this.getNavigatorInfo(this.currentDate);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        "eui--calendar-navigator": true
                    }}
                >
                    <div class={this.interactive ? "item previous-button" : "item previous-button disable"}
                        {...navigationAction(() => this.prev(this.calendarViewMode === CalendarViewEnum.week ? 0 : MinMaxValue.value), navigationName(this.hostEl, 'Previous period', 'دوره قبل'), !this.interactive)}
                        onClick={() => { this.prev(this.calendarViewMode == CalendarViewEnum.week ? 0 : MinMaxValue.value) }}>
                        <eui-icon name="chevron-left" type="mini" />
                    </div>
                    <div class="current-value" aria-live="polite" aria-atomic="true">
                        <span class="month">{MinMaxValue.text}</span>
                    </div>
                    <div class={this.interactive ? "item next-button" : "item next-button disable"}
                        {...navigationAction(() => this.next(this.calendarViewMode === CalendarViewEnum.week ? 0 : MinMaxValue.value), navigationName(this.hostEl, 'Next period', 'دوره بعد'), !this.interactive)}
                        onClick={() => { this.next(this.calendarViewMode == CalendarViewEnum.week ? 0 : MinMaxValue.value) }}>
                        <eui-icon name="chevron-right" type="mini" />
                    </div>
                </div>
            </Host>
        );
    }
}
