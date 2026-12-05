// holiday.service.ts

import { Holiday } from "../types";
import { HolidayEventType } from "../types";
import { fixedHolidays, jalaliHolidays } from "./holiday.data";
import { persianHolidayIndex } from "./holiday.converters";
import { civilDate, validCalendarMonth } from "./calendar.utils";

export class HolidayService {
    static getHolidaysForMonth(
        year: number,
        month: number,
        type: HolidayEventType = "none"
    ): Holiday[] {
        if (type === "none" || !validCalendarMonth(year, month)) return [];

        const result: Holiday[] = [];

        if (type === "international" || type === "both") {

            result.push(
                ...fixedHolidays.filter(h => h.month === month)
            );
        }

        if (type === "persian" || type === "both") {
            const lastDay = civilDate(year, month + 1, 0).getDate();
            for (let day = 1; day <= lastDay; day++) {
                const persian = persianHolidayIndex(civilDate(year, month, day));
                if (!persian) continue;
                for (const holiday of jalaliHolidays) {
                    if (holiday.month === persian.month && holiday.day === persian.day) {
                        result.push({ ...holiday, month, day });
                    }
                }
            }
        }

        return result
            .filter(
                (h, i, arr) =>
                    arr.findIndex(x =>
                        x.day === h.day &&
                        x.month === h.month &&
                        x.name === h.name
                    ) === i
            )
            .sort((a, b) => a.day - b.day)
            .map(holiday => ({ ...holiday }));
    }
}
