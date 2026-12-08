import { navigationAction, navigationDate } from 'packages/core/utils/helpers/navigationAccessibility';
import { CleanupScope } from 'packages/core/utils/helpers/lifecycle';
import { observeCalendarGeometry } from 'packages/core/utils/helpers/date/calendarGeometry';
import { Component, EventEmitter, Prop, h, Event, Element, State, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatHour12, civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { mergeEventsIntoPacks } from 'packages/core/utils/helpers/date/mergeEvents';
import { eventGeometryForDay, getEventsOfTheDay } from 'packages/core/utils/helpers/date/eventsOfTheDay';
import { HolidayService } from 'packages/core/utils/helpers/date/holiday.service';
import { CalendarEventType, Holiday, HolidayEventType } from 'packages/core/utils/helpers/types';
import { dayTimeHours } from 'packages/core/utils/helpers/date/holiday.data';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';


/** Displays a calendar day and its time-based event layout. */
@Component({
    tag: 'eui-day-view',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIDayView {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Gregorian calendar year used to construct the displayed dates. */
    @Prop() year!: number;
    /** Zero-based Gregorian month index (January is 0). */
    @Prop() month!: number; // 0-based
    /** Week context supplied by the Calendar; day rendering uses selectedDate or the year/month/day fallback. */
    @Prop() week!: number; // 0-based
    /** Zero-based day-of-month fallback used when selectedDate is not valid. */
    @Prop() day!: number; // 0-based
    /** Date used to render the day timeline; invalid or absent dates fall back to the date parts. */
    @Prop({ attribute: "selectedDate" }) selectedDate!: Date;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Calendar event records with startDate, dueDate and title, used to display events on intersecting local calendar days. */
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];

    /** Supporting calendar day activation carrying a Date copy from permitted day or event-area interaction. */
    @Event() dayClick?: EventEmitter<Date>;

    @State() pxPerHour: number = 0;
    @State() pxPerMinute: number = 0;

    @State() currentDay: number = 0;
    @State() cardDate?: Date;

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
        this.syncDay();
    }

    @Watch('day')
    @Watch('month')
    @Watch('year')
    @Watch('selectedDate')
    protected syncDay() {
        this.currentDay = this.day;
        this.cardDate = validDate(this.selectedDate);
    }

    changeDay = (e: CustomEvent<Date>) => {
        e.stopPropagation?.();
        const date = validDate(e.detail);
        if (!this.interactive || !date) return;
        this.cardDate = date;
        this.dayClick?.emit(new Date(this.cardDate));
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

        const date = this.cardDate ?? validDate(civilDate(this.year, this.month, this.currentDay + 1)) ?? new Date();
        const holidays = HolidayService.getHolidaysForMonth(
            date.getFullYear(),
            date.getMonth(),
            this.holidayEventType
        );

        const holidayMap = new Map<string, Holiday[]>();

        holidays.forEach(h => {
            const key = `${date.getFullYear()}-${h.month}-${h.day}`;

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
                            const todayEvents = getEventsOfTheDay(this.calendarEvents, date)
                            const events = mergeEventsIntoPacks(todayEvents);
                            const geometry = eventGeometryForDay(date, this.pxPerHour);
                            const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
                            const dayHolidays = holidayMap.get(key) ?? [];


                            return (
                                <div style={parseStyleString(this.styleValue)}
                                    class={{
                                        'day-cell': true,
                                    }}
                                    title={dayHolidays.map(h => h.name).join(' • ')}
                                    {...(this.interactive ? navigationAction(() => this.dayClick?.emit(new Date(date)), [navigationDate(this.hostEl, date), ...todayEvents.map(event => `${event.title}, ${formatHour12(event.startDate)} - ${formatHour12(event.dueDate)}`)].join(', ')) : { role: 'group', 'aria-label': navigationDate(this.hostEl, date) })}
                                    onClick={() => { if (this.interactive) this.dayClick?.emit(new Date(date)); }}
                                >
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
                            )
                        })()
                    }
                </div>
                <span class="month-card-container">
                    <eui-month-card interactive={this.interactive} month={date.getMonth()} year={date.getFullYear()} selectedDate={date} {...{ selectionControlled: true }} onDayClick={this.changeDay} holidayEventType={this.holidayEventType} />
                </span>
            </div >
        );
    }
}
