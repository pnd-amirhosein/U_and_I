import { backgroundImage, displayDate, displayText, isDisplayRecord, visualVariant } from 'packages/core/utils/helpers/presentation';
import { Component, Prop, h, Host, Element } from '@stencil/core';
import { getNativeAttributes } from 'packages/core/utils/helpers/nativeAttributes';
import { formatMonthYear, getRelativeDate } from 'packages/core/utils/helpers/date/calendar.utils';
import { FeedMode } from 'packages/core/utils/helpers/enums';
import { parseStyleString } from 'packages/core/utils/helpers/parseStyle';
import { FeedData } from 'packages/core/utils/helpers/types';

/** Displays supplied feed entries using the selected feed presentation mode. */
@Component({
    tag: 'eui-feed',
    styleUrl: "./feed.scss",
    shadow: false,
})
export class EUIFeed {
    @Element() hostEl!: HTMLElement;

    /** Inline CSS declaration string applied to the component’s rendered element. */
    @Prop({ attribute: "styleValue" }) styleValue?: string;
    /** Additional native attributes for the component’s rendered element; component-owned attributes and interaction rules may take precedence. */
    @Prop() nativeAttrs?: Record<string, any>;

    /** Feed presentation: timeLine, events, comment or career. */
    @Prop() mode: FeedMode = FeedMode.timeLine
    /** Feed entries with Title, description and optional icon, avatar, dates and career information. */
    @Prop() data: FeedData[] = [{ Title: "placeholder", description: "A placeholder description for" }]

    render() {

        const mode = visualVariant(this.mode, [FeedMode.timeLine, FeedMode.events, FeedMode.comment, FeedMode.career], FeedMode.timeLine);
        const items = Array.isArray(this.data) ? this.data.filter(isDisplayRecord) : [];
        const attrs = getNativeAttributes(this.hostEl.attributes, ['data', 'mode']);

        return (
            <Host>
                <div
                    style={parseStyleString(this.styleValue)}
                    {...attrs} {...this.nativeAttrs}
                    class={{
                        fd: true
                    }}
                >
                    {items.map(feedItem => {
                        switch (mode) {
                            case FeedMode.timeLine:
                                return (
                                    <div class="fd--time-line">
                                        <div class="dot"></div>
                                        <div class="description">{displayText(feedItem.description)}</div>
                                        <div class="title">{displayText(feedItem.Title)}</div>
                                    </div>
                                )
                            case FeedMode.events:
                                return (
                                    <div class="fd--events">
                                        <div class="icon" style={{ "backgroundColor": typeof feedItem.iconColor === 'string' ? feedItem.iconColor : undefined }}>
                                            <eui-icon
                                                type="mini"
                                                name={typeof feedItem.icon === 'string' && feedItem.icon ? feedItem.icon : "x-mark"}
                                                aria-hidden="true"
                                            />
                                        </div>
                                        <div class="description">{displayText(feedItem.description)}</div>
                                        <div class="title">{displayText(feedItem.Title)}</div>
                                    </div>
                                )
                            case FeedMode.comment:
                                const date = displayDate(feedItem.date);
                                const relative = date ? getRelativeDate(date) : '';
                                return (

                                    <div class="fd--comment">
                                        <div class="avatar" style={{ "background-image": backgroundImage(feedItem.avatar) }}></div>
                                        <div class="content">

                                            <div class="Title-bar">
                                                <div class="pre">Comment by</div>
                                                <div class="Title">{displayText(feedItem.Title)}</div>
                                            </div>
                                            <div class="date" title={date?.toDateString()}>{relative && (relative === 'Just now' ? relative : `${relative} ago`)}</div>
                                            <div class="description">{displayText(feedItem.description)}</div>
                                        </div>
                                    </div>
                                )
                            case FeedMode.career:
                                const startDate = displayDate(feedItem.date);
                                const dueDate = displayDate(feedItem.dueDate);
                                const duration = startDate && dueDate && dueDate >= startDate ? getRelativeDate(startDate, dueDate) : '';
                                const careers = Array.isArray(feedItem.careerData) ? feedItem.careerData.filter(isDisplayRecord) : [];
                                return (
                                    <div class="fd--career">
                                        <div class="avatar" style={{ "background-image": backgroundImage(feedItem.avatar) }}></div>
                                        <div class="main-data">
                                            <div class="title">{displayText(feedItem.Title)}</div>
                                            <div class="time-length">{duration}</div>
                                            <div class="time-pins">
                                                <div class="time-start">{startDate ? formatMonthYear(startDate) : ''}</div>
                                                <div class="separator">{startDate && dueDate ? '-' : ''}</div>
                                                <div class="time-end">{dueDate ? formatMonthYear(dueDate) : ''}</div>
                                                <div class="separator">{(startDate || dueDate) && displayText(feedItem.jobType) ? '-' : ''}</div>
                                                <div class="job-type">{displayText(feedItem.jobType)}</div>
                                            </div>
                                            <div class="time-length"></div>
                                        </div>
                                        {careers.map(career => {
                                            const start = displayDate(career.start), end = displayDate(career.end);
                                            const time = start && end && end >= start ? getRelativeDate(start, end) : '';
                                            return (
                                                <div class="career-row">
                                                    <span class="dot"></span>
                                                    <span class="data-row">
                                                        <span class="career-title">{displayText(career.Title)}</span>
                                                        <span class="for">{time ? 'for' : ''}</span>
                                                        <span class="time">{time}</span>
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )

                            default:
                                break;
                        }
                    })}
                </div>
            </Host>
        );
    }
}