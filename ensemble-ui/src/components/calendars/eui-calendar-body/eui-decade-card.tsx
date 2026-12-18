import { civilDate, validDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { NavigationCells, navigationName } from 'packages/core/utils/helpers/navigationAccessibility';
import { Watch, Component, EventEmitter, Prop, h, Event, Element, State } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { HolidayEventType } from 'packages/core/utils/helpers/types';

/** Displays a set of years for decade-level calendar selection. */
@Component({
    tag: 'eui-decade-card',
    shadow: false,
    styleUrl: "../calendars.scss"
})
export class EUIDecadeCard {
    @Element() hostEl!: HTMLElement;
    private navigation = new NavigationCells();

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Date used to derive the current decade and selected year. */
    @Prop({ attribute: "selectedDate" }) selectedDate?: Date;
    /** Optional first year of the displayed decade; otherwise derived from the current date. */
    @Prop({ attribute: "startingYear" }) startingYear?: number;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";
    /** Displays the card’s heading when true. */
    @Prop() showHeader: boolean = true

    /** Supporting decade card notification carrying a copy of the selected valid year date when interactive. */
    @Event() yearClick?: EventEmitter<Date>;

    @State() currentDate: Date = new Date();

    componentWillLoad() {
        this.currentDate = validDate(this.selectedDate) ?? new Date();
    }

    @Watch('selectedDate')
    protected syncSelectedDate() {
        const date = validDate(this.selectedDate);
        if (date) this.currentDate = date;
    }

    onClickEvent = (year: number) => {
        if (!this.interactive || !Number.isInteger(year)) return;
        const next = civilDate(year, this.currentDate.getMonth(), Math.min(this.currentDate.getDate(), civilDate(year, this.currentDate.getMonth() + 1, 0).getDate()));
        if (!validDate(next)) return;
        this.currentDate = next;
        this.yearClick?.emit(new Date(next));
    }

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, [
            'selectedDate',
            'startingYear',
            'interactive',
            'holidayEventType',
            'showHeader',
            'yearClick',
        ]);


        const year = this.currentDate.getFullYear();
        const decadeStart = Number.isInteger(this.startingYear) && Number.isFinite(+civilDate(this.startingYear!, 0)) ? this.startingYear! : Math.floor(year / 10) * 10;
        const decade = Array.from(
            { length: 12 },
            (_, i) => decadeStart - 1 + i
        );

        this.navigation.start(`${decadeStart}:${year}`, Math.max(0, decade.indexOf(year)), decade.length);
        return (
            <div
                style={parseStyleString(this.styleValue)}
                {...attrs} {...this.nativeAttrs} class="eui--dcdcard">

                <div class="decade-grid" role="group" aria-label={navigationName(this.hostEl, 'Years', 'سال‌ها')}>
                    {decade.map((year, i) => {
                        const isCurrentYear = this.currentDate.getFullYear() === year;
                        const prepostYear = Math.floor(decadeStart / 10) !== Math.floor(year / 10);

                        return (
                            <div
                                class={{
                                    'year-cell': true,
                                    'is-current': isCurrentYear,
                                    'is-selected': false,
                                    'is-next': prepostYear
                                }}
                                {...this.navigation.attributes(i, 3, () => this.onClickEvent(year), String(year), this.interactive)}
                                aria-pressed={this.interactive ? String(isCurrentYear) : undefined}
                                onClick={() => this.onClickEvent(year)}
                            >
                                {year}
                            </div>

                        );
                    })}
                </div>
            </div >
        );
    }
}
