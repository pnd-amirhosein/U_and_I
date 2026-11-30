export enum IconStyleEnum {
    solid = "solid",
    outline = "outline",
    mini = "mini",
    micro = "micro"
}

export enum CalendarViewEnum {
    year = "year",
    month = "month",
    week = "week",
    day = "day"
}

/** Narrow unknown event data to a supported calendar view. */
export function isCalendarView(value: unknown): value is CalendarViewEnum {
    return Object.values(CalendarViewEnum).some(view => view === value);
}

export enum DatepickerViewEnum {
    year = "year",
    month = "month",
    day = "day"
}

export enum FeedMode {
    timeLine = "timeLine",
    events = "events",
    comment = "comment",
    career = "career"
}