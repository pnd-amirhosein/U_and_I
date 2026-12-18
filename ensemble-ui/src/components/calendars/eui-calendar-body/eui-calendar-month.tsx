import { NavigationCells, navigationDate, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, EventEmitter, Prop, h, Event, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatHour12, getCalendarDays, civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { getEventsByDay } from 'packages/core/utils/helpers/date/eventsOfTheDay';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { CalendarEventType, Holiday, HolidayEventType } from 'packages/core/utils/helpers/types';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';


/** Displays a month grid with calendar event membership. */
@Component({
    tag: 'eui-month-view',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIMonthView {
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
    /** Date used as the current selection or navigation context for this calendar component. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Calendar event records with startDate, dueDate and title, used to display events on intersecting local calendar days. */
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];

    /** Supporting calendar month cell activation carrying the corresponding local Date on permitted pointer or keyboard activation. */
    @Event() dayClick?: EventEmitter<Date>;

    render() {

        const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const days = getCalendarDays(this.year, this.month);

        const eventsByDay = getEventsByDay(this.calendarEvents, days);
        const firstOfMonth = civilDate(this.year, this.month, 1);
        const lastOfMonth = civilDate(this.year, this.month + 1, 0);
        const todayKey = new Date().toDateString();
        const selectedKey = validDate(this.selectedDate)?.toDateString();
        const selectedIndex = days.findIndex(date => date.toDateString() === selectedKey);
        this.navigation.start(`${this.year}:${this.month}::${selectedKey}`, selectedIndex < 0 ? Math.max(0, days.findIndex(date => date.getMonth() === this.month)) : selectedIndex, days.length);

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'year',
            'month',
            'selectedDate',
            'interactive',
            'holidayEventType',
            'calendarEvents',
            'dayClick',
        ]);

        const holidayMap = new Map<string, Holiday[]>();
        const months = new Map(days.map(date => [`${date.getFullYear()}-${date.getMonth()}`, date]));
        for (const date of months.values()) {
            const holidays = HolidayService.getHolidaysForMonth(date.getFullYear(), date.getMonth(), this.holidayEventType);
            for (const holiday of holidays) {
                const key = `${date.getFullYear()}-${holiday.month}-${holiday.day}`;
                const entries = holidayMap.get(key) ?? [];
                entries.push(holiday);
                holidayMap.set(key, entries);
            }
        }

        return (
            <div
                style={parseStyleString(this.styleValue)}
                {...attrs} {...this.nativeAttrs} class="eui--mnv">

                <div class="weekdays">
                    {weekdays.map((day, i) => (
                        <div class={classNames("weekday", (i + 1) === 7 && "weekend")}>{day}</div>
                    ))}
                </div>
                <div class="days-grid" role="group" aria-label={navigationName(this.hostEl, 'Dates', 'تاریخ‌ها')}>
                    {days.map((date, i) => {
                        const isCurrentMonth = date.getMonth() === this.month;
                        const isPrevMonth = date < firstOfMonth;
                        const isNextMonth = date > lastOfMonth;
                        const isSelected =
                            date.toDateString() === selectedKey;
                        const isWeekend = (i + 1) % 7 == 0;
                        const IsToday = date.toDateString() === todayKey;
                        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                        const dayHolidays = holidayMap.get(key) ?? [];

                        const events = eventsByDay[i];

                        return (
                            <div
                                class={{
                                    'day-cell': true,
                                    'is-current': isCurrentMonth,
                                    'is-today': IsToday,
                                    'is-prev': isPrevMonth,
                                    'is-next': isNextMonth,
                                    'is-selected': isSelected ?? false,
                                    'is-weekend': isWeekend,
                                    'is-holiday': dayHolidays.some(x => x.isHoliday) ?? false,
                                }}
                                title={dayHolidays.map(h => h.name).join(' • ')}
                                {...this.navigation.attributes(i, 7, () => this.dayClick?.emit(date), [navigationDate(this.hostEl, date), dayHolidays.map(h => h.name).join('; '), events.map(event => `${event.title}, ${formatHour12(event.startDate)} - ${formatHour12(event.dueDate)}`).join("; ")].filter(Boolean).join(', '), this.interactive)}
                                aria-pressed={this.interactive ? String(!!isSelected) : undefined}
                                aria-current={IsToday ? 'date' : undefined}
                                onClick={() => { if (this.interactive) this.dayClick?.emit(date); }}
                            >
                                <span><span class="date-badge">{date.getDate()}</span></span>
                                {events && (events.map(event => (<span class="event">
                                    <span class="event-title">{event.title}</span>
                                    <span>{event.startDate < date ? "…" : formatHour12(event.startDate)}</span>
                                </span>)))}
                            </div>
                        );
                    })}
                </div>
            </div >
        );
    }
}
