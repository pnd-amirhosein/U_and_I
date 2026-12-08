import { NavigationCells, navigationDate, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Watch, Component, EventEmitter, Prop, h, Event, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { getCalendarDays, civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';
import { HolidayEventType } from 'packages/core/utils/helpers/types';
import { Holiday } from 'packages/core/utils/helpers/types';

/** Displays a compact month grid for date selection. */
@Component({
    tag: 'eui-month-card',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIMonthCard {
    @Element() hostEl!: HTMLElement;
    private navigation = new NavigationCells();

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Gregorian calendar year used to construct the displayed dates. */
    @Prop() year!: number;
    /** Zero-based Gregorian month index (January is 0). */
    @Prop() month!: number; // 0-based
    /** Initial selected day, or externally owned highlight when selectionControlled is true. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** When true, the parent owns the selected day (undefined means empty). */
    @Prop() selectionControlled: boolean = false;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Displays the card’s heading when true. */
    @Prop() showHeader: boolean = true

    /** Supporting month card notification carrying a copy of the selected valid day when interactive. */
    @Event() dayClick?: EventEmitter<Date>;

    @State() selectedDay: Date | undefined = new Date();

    componentWillLoad() {
        this.selectedDay = this.selectionControlled ? validDate(this.selectedDate) : validDate(this.selectedDate) ?? new Date();
    }

    @Watch('selectedDate')
    @Watch('selectionControlled')
    protected selectedDateChanged() {
        if (this.selectionControlled) this.selectedDay = validDate(this.selectedDate);
    }

    onClickEvent = (date: Date) => {
        const next = validDate(date);
        if (!this.interactive || !next) return;
        if (!this.selectionControlled) this.selectedDay = next;
        this.dayClick?.emit(new Date(next));
    }

    render() {

        const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const days = getCalendarDays(this.year, this.month);

        const selectedKey = this.selectedDay?.toDateString();
        const firstOfMonth = civilDate(this.year, this.month, 1);
        const lastOfMonth = civilDate(this.year, this.month + 1, 0);
        const todayKey = new Date().toDateString();
        const selectedIndex = days.findIndex(date => date.toDateString() === selectedKey);
        this.navigation.start(`${this.year}:${this.month}::${selectedKey}`, selectedIndex < 0 ? Math.max(0, days.findIndex(date => date.getMonth() === this.month)) : selectedIndex, days.length);

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'year',
            'month',
            'selectedDate', 'selectionControlled',
            'interactive',
            'holidayEventType',
            'showHeader',
            'dayClick',
        ]);

        const holidayMap = new Map<string, Holiday[]>();
        const months = new Map(days.map(date => [`${date.getFullYear()}-${date.getMonth()}`, date]));
        for (const date of months.values()) {
            for (const holiday of HolidayService.getHolidaysForMonth(date.getFullYear(), date.getMonth(), this.holidayEventType)) {
                const key = `${date.getFullYear()}-${holiday.month}-${holiday.day}`;
                holidayMap.set(key, [...(holidayMap.get(key) ?? []), holiday]);
            }
        }

        return (
            <div
                style={parseStyleString(this.styleValue)}
                {...attrs} {...this.nativeAttrs} class="eui--mntcard">

                {(() => {
                    if (this.showHeader)
                        return (<div class="weekdays">
                            {weekdays.map((day, i) => (
                                <div class={classNames("weekday", (i + 1) === 7 && "weekend")}>{day}</div>
                            ))}
                        </div>)
                    else return (<></>)
                })()}

                <div class="days-grid" role="group" aria-label={navigationName(this.hostEl, 'Dates', 'تاریخ‌ها')}>
                    {days.map((date, i) => {
                        const isCurrentMonth = date.getMonth() === this.month;
                        const isPrevMonth = date < firstOfMonth;
                        const isNextMonth = date > lastOfMonth;
                        const isSelected =
                            this.selectedDay &&
                            date.toDateString() === selectedKey;
                        const isWeekend = (i + 1) % 7 === 0;
                        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                        const dayHolidays = holidayMap.get(key) ?? [];

                        return (
                            <div
                                class={{
                                    'day-cell': true,
                                    'is-current': isCurrentMonth,
                                    'is-prev': isPrevMonth,
                                    'is-next': isNextMonth,
                                    'is-selected': isSelected ?? false,
                                    'is-weekend': isWeekend,
                                    'is-holiday': dayHolidays.some(x => x.isHoliday) ?? false,
                                }}
                                title={dayHolidays.map(h => h.name).join(' • ')}
                                {...this.navigation.attributes(i, 7, () => this.onClickEvent(date), [navigationDate(this.hostEl, date), dayHolidays.map(h => h.name).join('; ')].filter(Boolean).join(', '), this.interactive)}
                                aria-pressed={this.interactive ? String(!!isSelected) : undefined}
                                aria-current={date.toDateString() === todayKey ? 'date' : undefined}
                                onClick={() => { if (this.interactive) this.onClickEvent(date); }}
                            >
                                {date.getDate()}
                            </div>

                        );
                    })}
                </div>
            </div >
        );
    }
}
