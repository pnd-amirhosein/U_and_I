import type { IconStyleEnum } from './enums';

/** String variants accepted by the icon registry. */
export type IconType = `${IconStyleEnum}`;

/** Shared physical size scale for components that support sm/md/lg. */
export type ComponentSize = 'sm' | 'md' | 'lg';

/** Axis of a component's layout. */
export type Orientation = 'horizontal' | 'vertical';

/** Four-state checkbox value; 'null' is a string, not JavaScript null. */
export type CheckboxValue = 'null' | 'false' | 'partial' | 'true';

export type Alert = {
    message: string,
    type: "danger" | "success"
}

/** Result of evaluating synchronous text validation rules. */
export type ValidationResult =
    | { valid: true }
    | { valid: false; message?: string };

/** When local validation feedback becomes visible. */
export type ValidationDisplay = 'immediate' | 'blur';

export type Validation = {
    required?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
    custom?: (value: string) => boolean | string;
};

export type Holiday = {
    month: number; // 0-indexed
    day: number;   // 1-based
    name: string;
    isHoliday?: boolean;
}

export type HolidayEventType = "none" | "international" | "persian" | "both"

export type CalendarEventType = {
    startDate: Date,
    dueDate: Date
    title: string
}

export type CalendarEventPackType = {
    startDate: Date;
    dueDate: Date;
    calendarEvents: CalendarEventType[];
};

export interface NavigatorInfo {
    min: number;
    max: number;
    value: number;
    text: string;
}

export interface FeedData {
    Title: string,
    description: string
    icon?: string,
    iconColor?: string,
    avatar?: string
    date?: Date | string
    dueDate?: Date | string
    jobType?: string
    careerData?: CareerData[]
}

export interface CareerData {
    Title: string,
    start: Date | string,
    end: Date | string
}

export interface TabData {
    title?: string,
    icon?: string,
    /** @deprecated Use title. */
    Title?: string,
    /** @deprecated Use icon. */
    Icon?: string,
    badgeCounter?: string
}

export interface TreeData {
    id?: string;
    Title: string;
    Action?: () => void;
    Children?: TreeData[];
}

export interface BreadcrumbData {
    id: number
    icon?: string;
    title: string;
    action?: () => void;
}
/** Explicit value ownership for existing mutable controls. */
export type ValueMode = 'controlled' | 'uncontrolled';
