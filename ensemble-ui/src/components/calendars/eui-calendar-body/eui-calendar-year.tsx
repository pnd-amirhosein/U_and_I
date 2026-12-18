import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { HolidayEventType } from 'packages/core/utils/helpers/types'
import { monthNumberToText } from 'packages/core/utils/helpers/date/calendar.utils'

/** Displays a year using calendar month grids. */
@Component({
    tag: 'eui-year',
    styleUrl: "../calendars.scss",
    shadow: false,
})
export class EUIYearView {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;
    /** Enables calendar navigation or selection interactions for this component. */
    @Prop() interactive: boolean = true;
    /** Gregorian year supplied as a number or numeric string. */
    @Prop() year: number | string = 2000;
    /** Holiday dataset selection: none, international, persian or both. */
    @Prop({ attribute: "holidayEventType" }) holidayEventType: HolidayEventType = "none";

    render() {

        const attrs = getNativeAttributes(this.hostEl.attributes, ['year', 'holidayEventType', 'interactive']);

        const list = [];

        for (let i = 0; i < 12; i++) {
            list.push(<span class="month-box">
                <span>{monthNumberToText(i)}</span>
                <eui-month-card interactive={this.interactive} month={i} year={+this.year} holidayEventType={this.holidayEventType} />
            </span>);
        }

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        "eui--yrv": true
                    }}
                >
                    {list}
                </div>
            </Host>
        );
    }
}