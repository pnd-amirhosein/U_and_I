import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { observeCalendarGeometry } from 'packages/core/utils/helpers/date/calendarGeometry';
import { Component, EventEmitter, Prop, h, Event, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatHour12 } from 'packages/core/utils/helpers/date/calendar.utils';
import { mergeEventsIntoPacks } from 'packages/core/utils/helpers/date/mergeEvents';
import { getEventsOfTheDay } from 'packages/core/utils/helpers/date/eventsOfTheDay';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { CalendarEventType, Holiday, HolidayEventType } from 'packages/core/utils/helpers/types';
import { dayTimeHours } from 'packages/core/utils/helpers/date/holiday.data';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';


@Component({
    tag: 'eui-day-view',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIDayView {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() year!: number;
    @Prop() month!: number; // 0-based
    @Prop() week!: number; // 0-based
    @Prop() day!: number; // 0-based
    @Prop({ attribute: "selectedDate" }) selectedDate!: Date;
    @Prop() interactive: boolean = true;
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];

    @Event() dayClick?: EventEmitter<Date>;

    @State() pxPerHour: number = 0;
    @State() pxPerMinute: number = 0;

    @State() currentDay: number = 0;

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
        observeCalendarGeometry(this.hostEl, this.geometryScope, (hour, cardHeight) => {
            if (this.pxPerHour !== hour) {
                this.pxPerHour = hour;
                this.pxPerMinute = hour / 60;
            }
            const grid = this.hostEl.querySelector<HTMLElement>('.days-grid');
            if (grid && cardHeight !== undefined && grid.style.height !== `${cardHeight}px`) {
                grid.style.height = `${cardHeight}px`;
                grid.style.overflowY = 'auto';
            }
        });
    }

    componentWillLoad() {
        this.currentDay = this.day;
    }

    changeDay = (e: CustomEvent<Date>) => {
        const newValue = e.detail.getDate() - 1;
        this.currentDay = newValue;
    }

    render() {
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'year',
            'month',
            'week',
            'day',
            'selectedDate',
            'interactive',
            'holidayEventType',
            'calendarEvents',
            'dayClick',
        ]);

        const holidays = HolidayService.getHolidaysForMonth(
            this.year,
            this.month,
            this.holidayEventType
        );

        const holidayMap = new Map<string, Holiday[]>();

        holidays.forEach(h => {
            const key = `${this.year}-${h.month}-${h.day}`;

            if (!holidayMap.has(key)) {
                holidayMap.set(key, []);
            }

            holidayMap.get(key)!.push(h);
        });


        return (
            <div {...attrs} {...this.nativeAttrs} class="eui--day">
                <div class="days-grid">
                    <span class='day-cell'>
                        {dayTimeHours.map(x => (<span class="day-time static show">{x}</span>))}
                    </span>
                    {
                        (() => {
                            const todayEvents = getEventsOfTheDay(this.calendarEvents, new Date(this.year, this.month, this.currentDay + 1))
                            const events = mergeEventsIntoPacks(todayEvents);
                            const key = `${this.year}-${this.month + 1}-${this.currentDay + 1}`;
                            const dayHolidays = holidayMap.get(key) ?? [];


                            return (
                                <div style={parseStyleString(this.styleValue)}
                                    class={{
                                        'day-cell': true,
                                    }}
                                    title={dayHolidays.map(h => h.name).join(' • ')}
                                    onClick={() => this.dayClick?.emit(new Date(this.year, this.month, this.currentDay + 1))}
                                >
                                    <div class="day-box">
                                        <span class="event-box">
                                            {events && events.map(pack => {
                                                const dayStart = new Date(this.year, this.month, this.currentDay + 1);
                                                dayStart.setHours(0, 0, 0, 0);

                                                const dayEnd = new Date(this.year, this.month, this.currentDay + 1);
                                                dayEnd.setHours(23, 59, 59, 999);

                                                const visualStart = pack.startDate < dayStart ? dayStart : pack.startDate;

                                                const visualEnd = pack.dueDate > dayEnd ? dayEnd : pack.dueDate;

                                                const top =
                                                    this.pxPerHour *
                                                    ((visualStart.getHours() * 60 + visualStart.getMinutes()) / 60);

                                                const height =
                                                    this.pxPerHour *
                                                    ((visualEnd.getTime() - visualStart.getTime()) / (1000 * 60 * 60));

                                                return (
                                                    <span
                                                        class="event event-pack random-1"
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
                            )
                        })()
                    }
                </div>
                <span class="month-card-container">
                    <eui-month-card month={this.month} year={+this.year} onDayClick={this.changeDay} holidayEventType={this.holidayEventType} />
                </span>
            </div >
        );
    }
}
