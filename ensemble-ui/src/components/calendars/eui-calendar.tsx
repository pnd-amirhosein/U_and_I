import { Component, Prop, h, Element, State, Host, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { CalendarViewEnum, isCalendarView } from 'packages/core/utils/helpers/enums'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { getCurrentWeekIndex } from 'packages/core/utils/helpers/date/calendar.utils'
import type { CalendarEventType, HolidayEventType } from 'packages/core/utils/helpers/types';
@Component({
    tag: 'eui-calendar',
    styleUrl: "./calendars.scss",
    shadow: false,
})
export class EUICalendar {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "selectedDate" }) selectedDate: Date = new Date();
    @Prop() interactive: boolean = true;
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    @Prop({ attribute: "calendarEvents" }) calendarEvents: CalendarEventType[] = [];
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;

    @State() currentDate: Date = new Date();
    @State() currentViewMode: CalendarViewEnum = CalendarViewEnum.year;

    componentWillLoad() {
        this.currentDate = new Date(this.selectedDate) ?? new Date();
        this.currentViewMode = this.calendarViewMode ?? CalendarViewEnum.year;
    }

    @Watch('selectedDate')
    protected syncSelectedDate() {
        const date = new Date(this.selectedDate);
        if (Number.isFinite(+date)) this.currentDate = date;
    }

    @Watch('calendarViewMode')
    protected syncViewMode() {
        if (isCalendarView(this.calendarViewMode)) this.currentViewMode = this.calendarViewMode;
    }

    onDateChange = (e: CustomEvent<Date>) => {
        this.currentDate = new Date(e.detail);
    }

    onViewChange = (event: CustomEvent<unknown>) => {
        this.currentViewMode = isCalendarView(event.detail) ? event.detail : CalendarViewEnum.year;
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
