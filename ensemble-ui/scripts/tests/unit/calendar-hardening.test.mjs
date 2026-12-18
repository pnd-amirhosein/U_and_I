import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { component, evaluateSource, nodes, root, withClass } from '../helpers/component-source.mjs';

const path = join(root, 'packages/core/utils/helpers/date');
const load = file => evaluateSource(join(path, file + '.ts'), id => load(id.slice(2)));
const { civilDate, getCalendarDays, getCurrentWeekIndex, daysInMonth } = load('calendar.utils');
const { getEventsOfTheDay, eventDayGeometry } = load('eventsOfTheDay');
const { mergeEventsIntoPacks } = load('mergeEvents');
const { HolidayService } = load('holiday.service');
const { persianHolidayIndex } = load('holiday.converters');
const card = (name, cls) => component(`calendars/eui-calendar-body/${name}`, cls);
const picker = () => component('datepicker', 'EUIDatepicker');
const event = (title, startDate, dueDate) => ({title, startDate, dueDate});
const titles = events => events.map(event => event.title);

test('civil grids preserve years below 100 and reject malformed or unrepresentable months', () => {
    const date = civilDate(4, 1, 29);
    assert.equal(date.getFullYear(), 4); assert.equal(date.getDate(), 29); assert.equal(daysInMonth(date), 29);
    const days = getCalendarDays(4, 1); assert.equal(days.length, 42);
    assert.equal(days.filter(d => d.getMonth() === 1).length, 29);
    assert.equal(getCurrentWeekIndex(date, days), getCurrentWeekIndex(date));
    for(const [year,month] of [[NaN,0],[2024,NaN],[2024,12],[2024,-1],[2024,.5],[2024.5,1],[999999,0]]) assert.deepEqual(getCalendarDays(year,month),[]);
});

test('Persian holiday indices correctly bridge zero-based table entries and modern Nowruz dates', () => {
    assert.deepEqual(persianHolidayIndex(civilDate(2024,2,20)),{month:0,day:0});
    assert.deepEqual(persianHolidayIndex(civilDate(2025,2,20)),{month:11,day:29});
    assert.deepEqual(persianHolidayIndex(civilDate(2025,2,21)),{month:0,day:0});
    for(const [year, day] of [[2023,21],[2024,20],[2025,21],[2026,21]]) {
        const list=HolidayService.getHolidaysForMonth(year,2,'persian');
        assert.equal(list.find(h=>h.name==='جشن نوروز / جشن سال نو')?.day,day);
        assert.deepEqual(list.filter(h=>h.name==='عید نوروز').map(h=>h.day),[day+1,day+2,day+3]);
    }
});

test('Persian winter holidays map to the correct Gregorian year and returned rows are detached', () => {
    const yaldā=HolidayService.getHolidaysForMonth(2024,11,'persian').find(h=>h.name.includes('یلدا'));
    assert.equal(yaldā.day,20);
    assert.equal(HolidayService.getHolidaysForMonth(2025,1,'persian').find(h=>h.name==='پیروزی انقلاب اسلامی').day,10);
    const list=HolidayService.getHolidaysForMonth(2024,0,'both');
    const newYear=list.find(h=>h.name==="New Year's Day"); assert.equal(newYear.day,1); newYear.day=30;
    assert.equal(HolidayService.getHolidaysForMonth(2024,0,'both').find(h=>h.name==="New Year's Day").day,1);
    assert.deepEqual(HolidayService.getHolidaysForMonth(NaN,1,'both'),[]);
    assert.deepEqual(HolidayService.getHolidaysForMonth(2024,12,'both'),[]);
});

test('month cards include holidays in adjacent Gregorian month and year cells', () => {
    const c=card('eui-month-card','EUIMonthCard'); c.year=2024;c.month=11;c.holidayEventType='both';c.componentWillLoad();
    assert.ok(nodes(c.render(),withClass('day-cell')).some(n=>n.props.title?.includes("New Year's Day") && n.props.class['is-next']));
    c.year=2024;c.month=2;assert.ok(nodes(c.render(),withClass('day-cell')).some(n=>n.props.title?.includes('جشن نوروز / جشن سال نو') && n.children[0]===20));
});

test('malformed event collections and records are harmless in membership and direct packing', () => {
    const start=civilDate(2024,1,29), end=civilDate(2024,2,1);
    const good=event('valid',start,end);
    const data=[null,false,{},event(null,start,end),event('reversed',end,start),event('invalid',new Date(NaN),end),good];
    for(const bad of [null,undefined,{},false,'data']) {assert.deepEqual(getEventsOfTheDay(bad,start),[]);assert.deepEqual(mergeEventsIntoPacks(bad),[]);}
    assert.deepEqual(getEventsOfTheDay(data,start),[good]);
    assert.deepEqual(mergeEventsIntoPacks(data)[0].calendarEvents,[good]);
    assert.deepEqual(getEventsOfTheDay(data,null),[]);
});

test('multi-day membership across a leap day and year boundary preserves exclusive midnight ends', () => {
    const long=event('long',new Date(2024,1,28,23),civilDate(2024,2,2));
    assert.deepEqual([28,29].map(d=>titles(getEventsOfTheDay([long],civilDate(2024,1,d)))),[['long'],['long']]);
    assert.deepEqual(getEventsOfTheDay([long],civilDate(2024,2,2)),[]);
    const cross=event('cross',new Date(2024,11,31,23),new Date(2025,0,1,2));
    assert.equal(getEventsOfTheDay([cross],civilDate(2025,0,1)).length,1);
    assert.deepEqual(eventDayGeometry(cross.startDate,cross.dueDate,civilDate(2025,0,1),60),{top:0,height:120});
});

test('geometry rejects invalid scales and out-of-day or malformed intervals without NaN CSS', () => {
    const date=civilDate(2024,1,29),start=new Date(2024,1,29,9),end=new Date(2024,1,29,10);
    for(const scale of [0,-1,Infinity,NaN,Number.MAX_VALUE]) assert.deepEqual(eventDayGeometry(start,end,date,scale),{top:0,height:0});
    for(const [a,b] of [[end,start],[null,end],[new Date(NaN),end],[civilDate(2024,2,1),civilDate(2024,2,2)],[civilDate(2024,1,28),date]]) assert.deepEqual(eventDayGeometry(a,b,date,60),{top:0,height:0});
    assert.deepEqual(eventDayGeometry(start,start,date,60),{top:540,height:1});
});

test('timed membership follows local midnight on spring and autumn DST transitions', () => {
    const previous=process.env.TZ;process.env.TZ='America/New_York';
    try {
        for(const [month,day,hours] of [[2,10,23],[10,3,25]]) {
            const start=civilDate(2024,month,day),end=civilDate(2024,month,day+1);
            assert.equal((end-start)/3600000,hours);
            const all=event('all',start,end);
            assert.equal(getEventsOfTheDay([all],start).length,1);assert.equal(getEventsOfTheDay([all],end).length,0);
            assert.deepEqual(eventDayGeometry(start,end,start,60),{top:0,height:1440});
        }
    } finally { if(previous===undefined) delete process.env.TZ; else process.env.TZ=previous; }
});

test('invalid Calendar dates and modes fall back at initialization and reject invalid updates', () => {
    const c=component('calendars/eui-calendar','EUICalendar');c.selectedDate=new Date(NaN);c.calendarViewMode='bogus';c.componentWillLoad();
    assert.ok(Number.isFinite(+c.currentDate));assert.equal(c.currentViewMode,'year');
    const initial=+c.currentDate;c.onDateChange({detail:null});c.onViewChange({detail:'bogus'});assert.equal(+c.currentDate,initial);assert.equal(c.currentViewMode,'year');
    c.selectedDate=civilDate(2024,1,29);c.syncSelectedDate();c.selectedDate.setFullYear(2000);assert.equal(c.currentDate.getFullYear(),2024);
    c.interactive=false;c.onDateChange({detail:civilDate(2026,0,1)});assert.equal(c.currentDate.getFullYear(),2024);
});

test('rapid Calendar navigation uses live date instead of stale rendered callback and clones notifications', () => {
    const c=card('eui-calendar-navigator','EUICalendarNavigator');c.calendarViewMode='month';c.selectedDate=new Date(2024,0,31,15);c.componentWillLoad();
    const dates=[];c.dateChange={emit:date=>{dates.push(date.getMonth());date.setFullYear(2000);}};
    const next=nodes(c.render(),withClass('next-button'))[0].props.onClick;next();next();next();
    assert.deepEqual(dates,[1,2,3]);assert.equal(c.currentDate.getFullYear(),2024);assert.equal(c.currentDate.getDate(),29);
    c.calendarViewMode='day';c.currentDate=civilDate(2024,11,31);const advance=nodes(c.render(),withClass('next-button'))[0].props.onClick;advance();advance();assert.deepEqual(c.currentDate,civilDate(2025,0,2));
});

test('calendar card actions reject malformed dates and preserve selected state from event mutation', () => {
    const month=card('eui-month-card','EUIMonthCard');month.componentWillLoad();month.dayClick={emit:d=>d.setFullYear(2000)};
    month.onClickEvent(civilDate(2024,1,29));assert.equal(month.selectedDay.getFullYear(),2024);month.onClickEvent(new Date(NaN));assert.equal(month.selectedDay.getFullYear(),2024);
    const year=card('eui-year-card','EUIYearCard');year.selectedDate=new Date(2024,0,31);year.componentWillLoad();year.onClickEvent(1);assert.equal(year.currentDate.getDate(),29);year.onClickEvent(12);assert.equal(year.currentDate.getMonth(),1);
    const decade=card('eui-decade-card','EUIDecadeCard');decade.selectedDate=civilDate(2024,1,29);decade.componentWillLoad();decade.onClickEvent(2025);assert.equal(decade.currentDate.getDate(),28);decade.onClickEvent(NaN);assert.equal(decade.currentDate.getFullYear(),2025);
});

test('Month, Week and Day tolerate non-array events and invalid selected date inputs', () => {
    for(const [name, cls] of [['month','EUIMonthView'],['week','EUIWeekView'],['day','EUIDayView']]) {
        const c=card(`eui-calendar-${name}`,cls);Object.assign(c,{year:2024,month:1,week:NaN,day:28,selectedDate:'invalid',calendarEvents:null});
        c.componentWillLoad?.();assert.doesNotThrow(()=>c.render());
        assert.equal(nodes(c.render(),withClass('event-title')).length,0);
        if(name==='week')assert.equal(nodes(c.render(),withClass('day-cell')).length,8);
    }
});

test('Datepicker legacy date seeds editor, selected cell and reset value consistently', () => {
    const c=picker();c.date=civilDate(2024,1,29);c.componentWillLoad();
    const editor=()=>nodes(c.render(),n=>n.tag==='eui-input')[0].props.value;
    assert.equal(editor(),c.date.toDateString());assert.equal(+nodes(c.render(),n=>n.tag==='eui-month-card')[0].props.selectedDate,+c.date);
    c.date=civilDate(2025,0,1);c.legacyDateChanged();assert.equal(editor(),c.date.toDateString());
    c.formResetCallback();assert.equal(editor(),civilDate(2024,1,29).toDateString());
});

test('Datepicker invalid legacy input does not poison browsing or canonical accepted values', () => {
    const c=picker();c.date=new Date(NaN);c.value=null;c.componentWillLoad();assert.ok(Number.isFinite(+c.currentDate));assert.equal(c.dateCleared,true);
    c.date=civilDate(2024,0,1);c.legacyDateChanged();assert.equal(c.dateCleared,true);
    c.value=civilDate(2024,1,29);c.selectionChanged();const initial=+c.currentDate;
    c.changeDay({detail:null});c.changeMonth({detail:null});c.changeYear({detail:new Date(NaN)});assert.equal(+c.currentDate,initial);assert.equal(c.currentMonth,1);assert.equal(c.currentYear,2024);
    c.value=new Date(NaN);c.selectionChanged();assert.equal(c.dateCleared,true);assert.equal(+c.currentDate,initial);
});

test('Datepicker civil date selections and navigation preserve literal early years and isolate legacy notifications', () => {
    const c=picker();c.date=civilDate(99,11,31);c.componentWillLoad();c.nextMonth();assert.equal(c.currentYear,100);assert.equal(c.currentMonth,0);c.previousMonth();assert.equal(c.currentYear,99);
    const values=[];c.valueChange={emit:v=>values.push(v)};c.dateChanged={emit:d=>d.setFullYear(2024)};
    c.changeDay({detail:civilDate(99,11,1)});assert.equal(c.currentDate.getFullYear(),99);assert.equal(values[0].getFullYear(),99);
});
