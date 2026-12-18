import { NavigationCells, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Watch, Component, EventEmitter, Prop, h, Event, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { monthNumberToText, monthTextToNumber, civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { HolidayEventType } from 'packages/core/utils/helpers/types';
import { Holiday } from 'packages/core/utils/helpers/types';

/** Displays month choices for a year-level calendar selection. */
@Component({
    tag: 'eui-year-card',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIYearCard {
    @Element() hostEl!: HTMLElement;
    private navigation = new NavigationCells();

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Date used to derive the displayed year and current month. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Displays the card’s heading when true. */
    @Prop() showHeader: boolean = true

    /** Supporting year card notification carrying a copy of the selected valid month date when interactive. */
    @Event() monthClick?: EventEmitter<Date>;

    @State() currentDate: Date = new Date();

    componentWillLoad() {
        this.currentDate = validDate(this.selectedDate) ?? new Date();
    }

    @Watch('selectedDate')
    protected syncSelectedDate() {
        const date = validDate(this.selectedDate);
        if (date) this.currentDate = date;
    }

    onClickEvent = (month: number) => {

        if (!this.interactive || !Number.isInteger(month) || month < 0 || month > 11) return;
        const next = civilDate(this.currentDate.getFullYear(), month, Math.min(this.currentDate.getDate(), civilDate(this.currentDate.getFullYear(), month + 1, 0).getDate()));
        if (!validDate(next)) return;
        this.currentDate = next;
        this.monthClick?.emit(new Date(next));
    }

    render() {

        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

        this.navigation.start(`${this.currentDate.getFullYear()}:${this.currentDate.getMonth()}`, this.currentDate.getMonth(), 12);
        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'selectedDate',
            'interactive',
            'holidayEventType',
            'showHeader',
            'monthClick',
        ]);


        const holidayMap = new Map<string, Holiday[]>();

        return (
            <div
                style={parseStyleString(this.styleValue)}
                {...attrs} {...this.nativeAttrs} class="eui--yrcard">

                <div class="months-grid" role="group" aria-label={navigationName(this.hostEl, 'Months', 'ماه‌ها')}>
                    {months.map((month, i) => {
                        const isCurrentMonth = monthNumberToText(this.currentDate.getMonth()) === month;
                        const isWeekend = (i + 1) % 7 === 0;
                        const key = `${this.currentDate.getFullYear()}-${this.currentDate.getMonth()}-${this.currentDate.getDate()}`;
                        const dayHolidays = holidayMap.get(key) ?? [];

                        return (
                            <div
                                class={{
                                    'day-cell': true,
                                    'is-current': isCurrentMonth,
                                    'is-selected': false,
                                    'is-weekend': isWeekend,
                                    'is-holiday': dayHolidays.some(x => x.isHoliday) ?? false,
                                }}
                                title={dayHolidays.map(h => h.name).join(' • ')}
                                {...this.navigation.attributes(i, 3, () => this.onClickEvent(i), new Intl.DateTimeFormat(navigationName(this.hostEl, 'en', 'fa'), { calendar: 'gregory', month: 'long', year: 'numeric' }).format(civilDate(this.currentDate.getFullYear(), i, 1)), this.interactive)}
                                aria-pressed={this.interactive ? String(isCurrentMonth) : undefined}
                                onClick={() => this.onClickEvent(monthTextToNumber(month))}
                            >
                                {month}
                            </div>

                        );
                    })}
                </div>
            </div >
        );
    }
}
