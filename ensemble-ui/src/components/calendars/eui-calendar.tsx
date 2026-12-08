import { Component, Prop, h, Element, State, Host, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { CalendarViewEnum, isCalendarView } from 'packages/core/utils/helpers/enums'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { getCurrentWeekIndex, validDate } from 'packages/core/utils/helpers/date/calendar.utils'
import type { CalendarEventType, HolidayEventType } from 'packages/core/utils/helpers/types';
/** Displays calendar dates and events across its supported calendar views. */
@Component({
    tag: 'eui-calendar',
    styleUrl: "./calendars.scss",
    shadow: false,
})
export class EUICalendar {
    @Element() hostEl!: HTMLElement;

    /** Calendar navigation and selection context, initialized to the current date. */
    @Prop({ attribute: "selectedDate" }) selectedDate: Date = new Date();
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Calendar event records with startDate, dueDate and title, used to display events on intersecting local calendar days. */
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Calendar view granularity: year, month, week or day. */
    @Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;

    @State() currentDate: Date = new Date();
    @State() currentViewMode: CalendarViewEnum = CalendarViewEnum.year;

    componentWillLoad() {
        this.currentDate = validDate(this.selectedDate) ?? new Date();
        this.currentViewMode = isCalendarView(this.calendarViewMode) ? this.calendarViewMode : CalendarViewEnum.year;
    }

    @Watch('selectedDate')
    protected syncSelectedDate() {
        const date = validDate(this.selectedDate);
        if (date) this.currentDate = date;
    }

    @Watch('calendarViewMode')
    protected syncViewMode() {
        if (isCalendarView(this.calendarViewMode)) this.currentViewMode = this.calendarViewMode;
    }

    onDateChange = (e: CustomEvent<Date>) => {
        const date = validDate(e.detail);
        if (!this.interactive || !date) return;
        this.currentDate = date;
    }

    onViewChange = (event: CustomEvent<unknown>) => {
        if (this.interactive && isCalendarView(event.detail)) this.currentViewMode = event.detail;
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'selectedDate',
            'interactive',
            'holidayEventType',
            'calendarEvents',
            'calendarViewMode',
        ]);

        const year = new Date(this.currentDate).getFullYear();
        const month = new Date(this.currentDate).getMonth();
        const week = getCurrentWeekIndex(this.currentDate);
        const day = new Date(this.currentDate).getDate() - 1;

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}

                    class={{
                        "eui--calendar": true
                    }}
                >
                    <eui-calendar-header interactive={this.interactive} onDateChange={this.onDateChange} onViewChange={this.onViewChange} selectedDate={this.currentDate} calendarViewMode={this.currentViewMode} />
                    {
                        (() => {
                            switch (this.currentViewMode) {
                                case CalendarViewEnum.year:
                                    return (<eui-year {...{ interactive: this.interactive }} holidayEventType={this.holidayEventType} year={year} />);
                                case CalendarViewEnum.month:
                                    return (<eui-month-view interactive={this.interactive} selectedDate={this.currentDate} calendarEvents={this.calendarEvents} holidayEventType={this.holidayEventType} year={year} month={+month} />);
                                case CalendarViewEnum.week:
                                    return (<eui-week-view interactive={this.interactive} selectedDate={this.currentDate} calendarEvents={this.calendarEvents} holidayEventType={this.holidayEventType} year={year} month={+month} week={week} />)
                                case CalendarViewEnum.day:
                                    return (<eui-day-view interactive={this.interactive} onDayClick={this.onDateChange} selectedDate={this.currentDate} calendarEvents={this.calendarEvents} holidayEventType={this.holidayEventType} year={year} month={+month} week={week} day={day} />)
                                default:
                                    break;
                            }
                        })()
                    }

                </div>
            </Host>
        );
    }
}
