import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { component, evaluateSource, root, nodes, withClass } from '../helpers/component-source.mjs';
import { makeEvents } from '../../performance/fixtures.mjs';
const dir = join(root, 'packages/core/utils/helpers/date');
const load = name => evaluateSource(join(dir, name + '.ts'), id => load(id.slice(2)));
const { getEventsByDay, getEventsOfTheDay, eventGeometryForDay } = load('eventsOfTheDay');
const { civilDate, getCalendarDays } = load('calendar.utils');
const ev = (title, startDate, dueDate) => ({ title, startDate, dueDate });
// Independent copy of the pre-optimization membership contract.
function reference(events, date) {
    if (!(date instanceof Date) || !Number.isFinite(+date)) return [];
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1); end.setHours(0, 0, 0, 0);
    if (!Array.isArray(events) || !Number.isFinite(+start) || !Number.isFinite(+end)) return [];
    return events.filter(e => e && typeof e === 'object' && typeof e.title === 'string' &&
        e.startDate instanceof Date && e.dueDate instanceof Date && Number.isFinite(+e.startDate) &&
        Number.isFinite(+e.dueDate) && e.dueDate >= e.startDate && e.startDate < end &&
        (e.dueDate > start || (+e.startDate === +e.dueDate && e.startDate >= start)));
}
function equivalent(events, days) {
    const result = getEventsByDay(events, days);
    assert.equal(result.length, days.length);
    days.forEach((date,i) => {
        const expected = reference(events,date);
        assert.deepEqual(result[i], expected);
        assert.deepEqual(getEventsOfTheDay(events,date), expected);
        expected.forEach((event,j) => assert.equal(result[i][j],event));
    });
    return result;
}
test('index agrees with original 42-day membership for 5,000 events in source order', () => {
    const events = makeEvents(5000).reverse(), days = getCalendarDays(2024,1);
    const snapshot = events.slice();
    const result = equivalent(events,days);
    assert.equal(result.flat().length,5000); assert.deepEqual(events,snapshot);
});
test('index preserves overnight intervals, exact midnight ends, points, duplicates and leap days', () => {
    const d = (day,h=0) => new Date(2024,1,day,h);
    const long = ev('long',d(27,22),d(30)), point = ev('point',d(29),d(29));
    const events = [point,long,ev('end',d(28,22),d(29)),long,ev('outside',d(2),d(3)),null,{},ev('bad',d(29),d(28)),ev('invalid',new Date(NaN),d(29))];
    const days = [d(29,12),d(28),d(29),d(30),null,new Date(NaN),d(27),d(31)];
    const result = equivalent(events,days);
    assert.deepEqual(result[0],[point,long,long]); assert.notEqual(result[0],result[2]); assert.deepEqual(result[3],[]);
    for (const bad of [null,undefined,{},'bad']) equivalent(bad,days);
    assert.deepEqual(getEventsByDay(events,[]),[]);
});
test('day index supports sparse and unordered requested dates, long intervals and extreme dates', () => {
    const days = [civilDate(2025,0,1),civilDate(99,0,1),civilDate(2024,0,1),new Date(8640000000000000),new Date(-8640000000000000)];
    const events = [ev('long',civilDate(90,0,1),civilDate(2030,0,1)),ev('new year',civilDate(2024,11,31),civilDate(2025,0,2))];
    equivalent(events,days);
});
test('index remains live across in-place consumer mutations and validates each record once', () => {
    let reads=0;
    const item = { get title(){ reads++; return 'live'; },startDate:civilDate(2024,1,1),dueDate:civilDate(2024,1,2) };
    const days=getCalendarDays(2024,1), events=[item];
    assert.equal(getEventsByDay(events,days).flat().length,1); assert.equal(reads,1);
    item.dueDate.setDate(4); assert.equal(getEventsByDay(events,days).flat().length,3); assert.equal(reads,2);
    events.splice(0,1); assert.equal(getEventsByDay(events,days).flat().length,0);
});
test('local DST days, repeated hours and skipped civil days agree with original membership', () => {
    const prev=process.env.TZ;
    try {
        for (const [zone,year,month,day] of [['America/New_York',2024,2,10],['America/New_York',2024,10,3],['Asia/Tehran',2021,0,1],['Pacific/Apia',2011,11,30],['America/Sao_Paulo',2018,10,4]]) {
            process.env.TZ=zone;
            const dates=Array.from({length:5},(_,i)=>civilDate(year,month,day+i-2));
            const events=dates.flatMap((d,i)=>[ev(`point${i}`,d,d),ev(`range${i}`,new Date(+d-3600000),new Date(+d+3600000))]);
            equivalent(events,dates);
        }
    } finally { if(prev===undefined) delete process.env.TZ; else process.env.TZ=prev; }
});
test('prepared geometry preserves clipping, fractional positions, points and invalid scale behavior', () => {
    const date=new Date(2024,1,29), geometry=eventGeometryForDay(date,60);
    assert.deepEqual(geometry(new Date(2024,1,28,23),new Date(2024,1,29,1,15)),{top:0,height:75});
    assert.deepEqual(geometry(new Date(2024,1,29,9,30),new Date(2024,1,29,10,45)),{top:570,height:75});
    assert.deepEqual(geometry(new Date(2024,1,29,23),new Date(2024,2,1,2)),{top:1380,height:60});
    assert.deepEqual(geometry(date,date),{top:0,height:1});
    assert.deepEqual(geometry(new Date(2024,1,28),date),{top:0,height:0});
    for(const scale of [NaN,Infinity,-1,0]) assert.deepEqual(eventGeometryForDay(date,scale)(date,date),{top:0,height:0});
    assert.deepEqual(eventGeometryForDay(new Date(NaN),60)(date,date),{top:0,height:0});
});
test('Month and Week render fresh event membership after consumer mutation and preserve order', () => {
    const day=civilDate(2024,1,29), event=ev('first',day,new Date(2024,2,1));
    for(const [kind,name] of [['month','EUIMonthView'],['week','EUIWeekView']]) {
        const c=component(`calendars/eui-calendar-body/eui-calendar-${kind}`,name);
        Object.assign(c,{year:2024,month:1,week:4,selectedDate:day,calendarEvents:[event],pxPerHour:60});
        const titles=()=>nodes(c.render(),withClass('event-title')).map(n=>n.children[0]);
        assert.deepEqual(titles(),['first']);
        event.dueDate.setDate(2); assert.deepEqual(titles(),['first','first']);
        event.dueDate.setDate(1); c.calendarEvents=[]; assert.deepEqual(titles(),[]);
    }
});
