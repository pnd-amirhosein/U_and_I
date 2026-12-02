import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { HolidayEventType } from 'packages/core/utils/helpers/types'
import { monthNumberToText } from 'packages/core/utils/helpers/date/calendar.utils'

@Component({
    tag: 'eui-year',
    styleUrl: "../calendars.scss",
    shadow: false,
})
export class EUIYearView {
    @Element() hostEl!: HTMLElement;

    @Prop({ attribute: "styleValue" }) styleValue?: string;
    @Prop() nativeAttrs?: Record<string, any>;
    @Prop() interactive: boolean = true;
    @Prop() year: number | string = 2000;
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