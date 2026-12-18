import { NavigationCells, navigationDate, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { observeCalendarGeometry } from 'packages/core/utils/helpers/date/calendarGeometry';
import { Component, EventEmitter, Prop, h, Event, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatHour12, getCalendarDays, removeExtraWeek, civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { mergeEventsIntoPacks } from 'packages/core/utils/helpers/date/mergeEvents';
import { eventGeometryForDay, getEventsByDay } from 'packages/core/utils/helpers/date/eventsOfTheDay';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { CalendarEventType, Holiday, HolidayEventType } from 'packages/core/utils/helpers/types';
import { dayTimeHours } from 'packages/core/utils/helpers/date/holiday.data';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { classNames } from 'packages/core/utils/helpers/classNames';


/** Displays calendar days and time-based events for a week. */
@Component({
    tag: 'eui-week-view',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIWeekView {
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
    /** Zero-based week index within the displayed month grid. */
    @Prop() week!: number; // 0-based
    /** Date used as the current selection or navigation context for this calendar component. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Calendar event records with startDate, dueDate and title, used to display events on intersecting local calendar days. */
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];

    /** Supporting calendar week cell activation carrying the corresponding local Date on permitted pointer or keyboard activation. */
    @Event() dayClick?: EventEmitter<Date>;

    @State() pxPerHour: number = 0;
    @State() pxPerMinute: number = 0;

    private geometryScope = new CleanupScope();
    private geometryLoaded = false;

    componentDidLoad() {
        this.geometryLoaded = true;
        this.observeGeometry();
    }

    connectedCallback() {
        if (this.geometryLoaded) this.observeGeometry();
    }

    disconnectedCallback() { this.geometryScope.clear(); }

    private observeGeometry() {
        observeCalendarGeometry(this.hostEl, this.geometryScope, (hour) => {
            if (this.pxPerHour !== hour) {
                this.pxPerHour = hour;
                this.pxPerMinute = hour / 60;
            }
        });
    }

    render() {
        const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const days = getCalendarDays(this.year, this.month);
        const trimmedDays = removeExtraWeek(days, this.month);
        const week = Number.isInteger(this.week) && this.week >= 0 ? Math.min(this.week, Math.max(0, trimmedDays.length / 7 - 1)) : 0;
        const selectedWeek = trimmedDays.slice(week * 7, (week + 1) * 7);

        const eventsByDay = getEventsByDay(this.calendarEvents, selectedWeek);
        const firstOfMonth = civilDate(this.year, this.month, 1);
        const lastOfMonth = civilDate(this.year, this.month + 1, 0);
        const todayKey = new Date().toDateString();
        const selectedKey = validDate(this.selectedDate)?.toDateString();
        const selectedIndex = selectedWeek.findIndex(date => date.toDateString() === selectedKey);
        this.navigation.start(`${this.year}:${this.month}:${this.week}:${selectedKey}`, selectedIndex < 0 ? Math.max(0, selectedWeek.findIndex(date => date.getMonth() === this.month)) : selectedIndex, selectedWeek.length);

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'year',
            'month',
            'week',
            'selectedDate',
            'interactive',
            'holidayEventType',
            'calendarEvents',
            'dayClick',
        ]);

        const holidayMap = new Map<string, Holiday[]>();
        const months = new Map(selectedWeek.map(date => [`${date.getFullYear()}-${date.getMonth()}`, date]));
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
                {...attrs} {...this.nativeAttrs} class="eui--wkv">
                <div class="days-grid" role="group" aria-label={navigationName(this.hostEl, 'Dates', 'تاریخ‌ها')}>
                    <span class='day-cell'>
                        <div class="week-days hide">
                            <div class="weekday">/</div>
                            <span><span class="date-badge">/</span></span>
                        </div>
                        {dayTimeHours.map(x => (<span class="day-time static show">{x}</span>))}
                    </span>
                    {selectedWeek.map((date, i) => {
                        const isCurrentMonth = date.getMonth() === this.month;
                        const isPrevMonth = date < firstOfMonth;
                        const isNextMonth = date > lastOfMonth;
                        const isSelected =
                            date.toDateString() === selectedKey;
                        const isWeekend = (i + 1) % 7 == 0;
                        const IsToday = date.toDateString() === todayKey;
                        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                        const dayHolidays = holidayMap.get(key) ?? [];

                        const todayEvents = eventsByDay[i]
                        const events = mergeEventsIntoPacks(todayEvents);
                        const geometry = eventGeometryForDay(date, this.pxPerHour);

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
                                {...this.navigation.attributes(i, 7, () => this.dayClick?.emit(date), [navigationDate(this.hostEl, date), dayHolidays.map(h => h.name).join('; '), todayEvents.map(event => `${event.title}, ${formatHour12(event.startDate)} - ${formatHour12(event.dueDate)}`).join("; ")].filter(Boolean).join(', '), this.interactive)}
                                aria-pressed={this.interactive ? String(!!isSelected) : undefined}
                                aria-current={IsToday ? 'date' : undefined}
                                onClick={() => { if (this.interactive) this.dayClick?.emit(date); }}
                            >
                                <div class="week-days">
                                    <div class={classNames("weekday", (i + 1) === 7 && "weekend")}>{weekdays[i]}</div>
                                    <span><span class="date-badge">{date.getDate()}</span></span>
                                </div>
                                <div class="day-box">
                                    <span class="event-box">
                                        {events && events.map(pack => {
                                            const { top, height } = geometry(pack.startDate, pack.dueDate);

                                            return (
                                                <span
                                                    class="event event-pack random-1"
                                                    title={pack.calendarEvents.map(e => `${e.title} (${formatHour12(e.startDate)} - ${formatHour12(e.dueDate)})`).join("\n")}
                                                    style={{
                                                        top: top + "px",
                                                        height: height + "px" // precise hours including minutes
                                                    }}
                                                    onClick={(ev) => {
                                                        ev.stopPropagation();
                                                    }}
                                                >
                                                    {/* Render each event inside the pack as a title/date pair */}
                                                    {pack.calendarEvents.map((e, i) => (
                                                        <div key={i} class="event">
                                                            <span class="event-title" title={e.title}>{e.title}</span>
                                                            <span class="event-time">{formatHour12(e.startDate)} - {formatHour12(e.dueDate)}</span>
                                                        </div>
                                                    ))}
                                                </span>
                                            )
                                        })}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div >
        );
    }
}
