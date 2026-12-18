import { navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Component, EventEmitter, Prop, h, Event, Element, State, Host, Watch } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { CalendarViewEnum, isCalendarView } from 'packages/core/utils/helpers/enums'
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { monthNumberToText, validDate } from 'packages/core/utils/helpers/date/calendar.utils'
import { internalValueChangeListener } from 'packages/core/utils/helpers/events';
import { readField } from 'packages/core/utils/helpers/deep';

/** Displays calendar header controls for navigating dates and changing the view. */
@Component({
    tag: 'eui-calendar-header',
    styleUrl: "../calendars.scss",
    shadow: false,
})
export class EUICalendarHeader {
    @Element() hostEl!: HTMLElement;

    /** Date displayed in the header and used for navigation context. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;

    /** Calendar view granularity: year, month, week or day. */
    @Prop({ attribute: "calendarViewMode" }) calendarViewMode: CalendarViewEnum = CalendarViewEnum.year;

    /** Supporting calendar header notification carrying a copy of the validated navigation date when interactive. */
    @Event() dateChange?: EventEmitter<Date>;
    /** Supporting calendar header notification carrying the selected valid CalendarViewEnum when interactive. */
    @Event() viewChange?: EventEmitter<CalendarViewEnum>;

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

    onViewChange = (event: CustomEvent<unknown>) => {

        if (!this.interactive) return;
        const newView = readField(event.detail, "name");
        if (!isCalendarView(newView)) return;

        this.currentViewMode = newView

        this.viewChange?.emit(this.currentViewMode)
    }

    changeDate = (e: CustomEvent<Date>) => {
        if (!this.interactive) return;
        const date = validDate(e.detail);
        if (!this.interactive || !date) return;
        this.currentDate = date;
        this.dateChange?.emit(new Date(this.currentDate))
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'selectedDate',
            'interactive',
            'calendarViewMode',
            'dateChange',
            'viewChange',
        ]);

        const data = Object.values(CalendarViewEnum).map(x => ({ name: x }));

        const year = new Date(this.currentDate).getFullYear();
        const month = monthNumberToText(new Date(this.currentDate).getMonth(), "short");
        const day = new Date(this.currentDate).getDate();


        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        "eui--calendar-header": true
                    }}
                >
                    <div class="toolbar">
                        <div class="right-bar">
                            <span class="month">{month},</span>
                            <span class="day">{day},</span>
                            <span class="year">{year}</span>
                        </div>
                        <span class="left-bar">
                            <eui-calendar-navigator interactive={this.interactive} onDateChange={this.changeDate} selectedDate={this.currentDate} calendarViewMode={this.currentViewMode} />
                            <eui-dropdown
                                data={data}
                                {...{ disabled: !this.interactive }}
                                aria-label={navigationName(this.hostEl, 'Calendar view', 'نمای تقویم')}
                                {...{ value: data.find(item => item.name === this.currentViewMode) }}
                                defaultValue={this.currentViewMode}
                                displayField="name"
                                onItemSelected={this.onViewChange}
                                placeholder="Search views..."
                                noClearButton={true}
                                {...internalValueChangeListener}
                            />
                        </span>
                    </div>
                </div>
            </Host>
        );
    }
}
