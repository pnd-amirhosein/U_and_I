import { NavigationCells, navigationDate, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, EventEmitter, Prop, h, Event, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatHour12, getCalendarDays } from 'packages/core/utils/helpers/date/calendar.utils';
import { getEventsOfTheDay } from 'packages/core/utils/helpers/date/eventsOfTheDay';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { CalendarEventType, Holiday, HolidayEventType } from 'packages/core/utils/helpers/types';
import { isToday } from 'packages/core/utils/helpers/date/isToday';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';


@Component({
    tag: 'eui-month-view',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIMonthView {
    @Element() hostEl!: HTMLElement;
    private navigation = new NavigationCells();

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() year!: number;
    @Prop() month!: number; // 0-based
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    @Prop() interactive: boolean = true;
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];

    @Event() dayClick?: EventEmitter<Date>;

    render() {

        const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const days = getCalendarDays(this.year, this.month);

        const selectedIndex = days.findIndex(date => date.toDateString() === this.selectedDate?.toDateString());
        this.navigation.start(`${this.year}:${this.month}::${this.selectedDate?.toDateString()}`, selectedIndex < 0 ? Math.max(0, days.findIndex(date => date.getMonth() === this.month)) : selectedIndex, days.length);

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
                        const isPrevMonth = date < new Date(this.year, this.month, 1);
                        const isNextMonth = date > new Date(this.year, this.month + 1, 0);
                        const isSelected =
                            this.selectedDate &&
                            date.toDateString() === this.selectedDate.toDateString();
                        const isWeekend = (i + 1) % 7 == 0;
                        const IsToday = isToday(date);
                        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                        const dayHolidays = holidayMap.get(key) ?? [];

                        const events = getEventsOfTheDay(this.calendarEvents, date);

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
                                aria-current={date.toDateString() === new Date().toDateString() ? 'date' : undefined}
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
