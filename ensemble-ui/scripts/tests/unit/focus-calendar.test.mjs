import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { component, evaluateSource, nodes, root, withClass } from '../helpers/component-source.mjs';

const source = (file, req = id => { throw new Error(id); }) => evaluateSource(join(root, 'packages/core/utils/helpers', file + '.ts'), req);
const { getEventsOfTheDay, eventDayGeometry } = source('date/eventsOfTheDay');
const { mergeEventsIntoPacks } = source('date/mergeEvents', id => source('date/' + id.slice(2)));
const calendar = source('date/calendar.utils');
const { choiceKeyIndex } = source('keyboard');
const date = (day, hour = 0, minute = 0) => new Date(2026, 5, day, hour, minute);
const event = (title, startDate, dueDate) => ({ title, startDate, dueDate });
const events = [event('wrong month', new Date(2026, 0, 13, 9), new Date(2026, 0, 13, 10)),
    event('wrong year', new Date(2025, 5, 13, 9), new Date(2025, 5, 13, 10)),
    event('overnight', date(12, 23), date(13, 1, 30)),
    event('midnight end', date(12, 22), date(13)),
    event('meeting', date(13, 9, 15), date(13, 10, 45)),
    event('overlap', date(13, 10), date(13, 12)),
    event('touching', date(13, 12), date(13, 13)),
    event('point', date(13, 16), date(13, 16)),
    event('invalid', new Date(NaN), date(13)), event('reversed', date(14), date(13)),
    event('not a date', '2026-06-13', date(13, 13))];
const titles = list => list.map(e => e.title);
const renderTitles = node => nodes(node, withClass('event-title')).map(n => n.children[0]);
const calendarView = kind => component(`calendars/eui-calendar-body/eui-calendar-${kind}`, `EUI${kind[0].toUpperCase()+kind.slice(1)}View`);
const configure = (view, day = 13) => Object.assign(view, { year: 2026, month: 5, week: calendar.getCurrentWeekIndex(date(day)), day: day - 1, currentDay: day - 1, selectedDate: date(day), calendarEvents: events, pxPerHour: 72 });
const key = (name, target = {}) => ({ key: name, currentTarget: target, prevented: false, preventDefault() { this.prevented = true; } });

test('Calendar day membership compares full local dates, clips midnight ends, accepts points and rejects malformed intervals', () => {
    assert.deepEqual(titles(getEventsOfTheDay(events, date(13))), ['overnight','meeting','overlap','touching','point']);
    assert.deepEqual(titles(getEventsOfTheDay(events, date(12))), ['overnight','midnight end']);
    assert.deepEqual(getEventsOfTheDay(events, date(14)), []);
    assert.equal(events[2].startDate.getHours(),23);
});
test('Calendar month and week render identical day membership including adjacent-month cells', () => {
    const month = configure(calendarView('month'));
    const week = configure(calendarView('week'));
    const monthCells = nodes(month.render(), withClass('day-cell'));
    const weekCells = nodes(week.render(), withClass('day-cell')).slice(1);
    const days = calendar.getCalendarDays(2026,5);
    for (let i=0;i<monthCells.length;i++) assert.deepEqual(renderTitles(monthCells[i]), titles(getEventsOfTheDay(events,days[i])));
    for (let i=0;i<weekCells.length;i++) assert.deepEqual(renderTitles(weekCells[i]), titles(getEventsOfTheDay(events,days[week.week*7+i])).sort((a,b)=>events.find(e=>e.title===a).startDate-events.find(e=>e.title===b).startDate));
    const adjacent = event('June-July',date(30,23),new Date(2026,6,1,2));
    month.calendarEvents=[adjacent];
    assert.equal(nodes(month.render(),withClass('event-title')).length,2);
});
test('Calendar Day renders the exact navigator date, updates on prop changes and preserves full adjacent-card dates', () => {
    const parent=component('calendars/eui-calendar','EUICalendar');parent.selectedDate=date(13);parent.calendarViewMode='day';parent.componentWillLoad();
    const props=nodes(parent.render(),n=>n.tag==='eui-day-view')[0].props;
    assert.equal(props.day,12);
    const day=configure(calendarView('day'));day.componentWillLoad();
    assert.deepEqual(renderTitles(day.render()),['overnight','meeting','overlap','touching','point']);
    day.day=11;day.selectedDate=date(12);day.syncDay();assert.deepEqual(renderTitles(day.render()),['midnight end','overnight']);
    const next=new Date(2026,6,1);day.calendarEvents=[event('next month',next,new Date(2026,6,1,1))];
    day.dayClick={emit: value=>parent.onDateChange({detail:value})};day.changeDay({detail:next,stopPropagation(){}});
    assert.deepEqual(renderTitles(day.render()),['next month']);
    assert.equal(nodes(day.render(),n=>n.tag==='eui-month-card')[0].props.month,6);
    assert.equal(parent.currentDate.getMonth(),6);
    assert.equal(parent.currentDate.getDate(),1);
    const header=component('calendars/eui-calendar-body/eui-calendar-header','EUICalendarHeader');header.selectedDate=next;header.syncSelectedDate();assert.equal(+header.currentDate,+next);
    const nav=component('calendars/eui-calendar-body/eui-calendar-navigator','EUICalendarNavigator');nav.selectedDate=next;nav.syncSelectedDate();assert.equal(+nav.currentDate,+next);
});
test('Timed event packs retain overlap but separate adjacent intervals, preserve inputs and clip wall-clock geometry', () => {
    const original=events.slice();const list=getEventsOfTheDay(events,date(13));const packs=mergeEventsIntoPacks(list);
    assert.deepEqual(packs.map(p=>titles(p.calendarEvents)),[['overnight'],['meeting','overlap'],['touching'],['point']]);
    assert.deepEqual(eventDayGeometry(packs[0].startDate,packs[0].dueDate,date(13),72),{top:0,height:108});
    assert.deepEqual(eventDayGeometry(date(13,9,15),date(13,10,45),date(13),72),{top:666,height:108});
    assert.deepEqual(eventDayGeometry(date(13,23),date(14,1),date(13),72),{top:1656,height:72});
    assert.deepEqual(eventDayGeometry(date(13,16),date(13,16),date(13),72),{top:1152,height:1});
    assert.deepEqual(events,original);
    assert.equal(calendar.formatHour12(date(13,0,5)),'12:05am');assert.equal(calendar.formatHour12(date(13,12,5)),'12:05pm');
    for(const view of ['day','week']) assert.equal(nodes(configure(calendarView(view)).render(),withClass('day-time')).length,24);
});
test('Calendar navigator clamps month/year transitions without skipping short months',()=>{
    const nav=component('calendars/eui-calendar-body/eui-calendar-navigator','EUICalendarNavigator');nav.calendarViewMode='month';nav.currentDate=new Date(2024,0,31,15);const next=nav.createNewDate(1);assert.equal(next.getMonth(),1);assert.equal(next.getDate(),29);assert.equal(next.getHours(),15);
    nav.calendarViewMode='year';nav.currentDate=next;assert.equal(nav.createNewDate(2025).getDate(),28);
});
test('Slider exposes a bounded range, directional keys, Home/End and Page steps without bypassing value ownership or locks',()=>{
    for(const rtl of [false,true]) for(const controlled of [false,true]){
        const c=component('slider','EUISlider');c.value=.5;c.valueMode=controlled?'controlled':'uncontrolled';c.componentWillLoad();
        const legacy=[],values=[];c.change={emit:v=>legacy.push(v)};c.valueChange={emit:v=>values.push(v)};
        const target={ownerDocument:{defaultView:{getComputedStyle:()=>({direction:rtl?'rtl':'ltr'})}}};
        const render=()=>nodes(c.render(),withClass('sld'))[0].props;
        assert.equal(render().role,'slider');assert.equal(render()['aria-valuenow'],50);
        for(const [name,expected] of [['ArrowRight',rtl?.49:.51],['Home',0],['End',1],['PageDown',controlled?.4:.9]]){
            const e=key(name,target);render().onKeyDown(e);assert.ok(e.prevented);assert.equal(legacy.at(-1),expected);assert.equal(c.value_state,controlled?.5:expected);
        }
        c.readonly=true;const before=legacy.length;render().onKeyDown(key('ArrowUp',target));assert.equal(legacy.length,before);assert.equal(render()['aria-readonly'],'true');
        c.disabled=true;assert.equal(render().tabindex,-1);
    }
});
test('Choice keys skip disabled entries, wrap, and use physical arrow directions in RTL',()=>{
    assert.equal(choiceKeyIndex('ArrowRight',0,[0,2],false),2);assert.equal(choiceKeyIndex('ArrowRight',2,[0,2],false),0);
    assert.equal(choiceKeyIndex('ArrowRight',2,[0,1,2],true),1);assert.equal(choiceKeyIndex('Home',2,[1,2],false),1);assert.equal(choiceKeyIndex('End',1,[1,2],false),2);assert.equal(choiceKeyIndex('Tab',1,[1],false),undefined);
});
test('Toggle exposes one roving tab stop, keyboard selection skips disabled options and controlled state stays authoritative',()=>{
    for(const controlled of [false,true]){
        const c=component('toggle','EUIToggle');c.data=[{text:'A'},{text:'B',disabled:true},{text:'C'}];c.valueMode=controlled?'controlled':'uncontrolled';c.componentWillLoad();
        const legacy=[],values=[],focus=[];c.valueChanged={emit:v=>legacy.push(v)};c.valueChange={emit:v=>values.push(v)};
        c.hostEl.querySelectorAll=()=>c.data.map((_,i)=>({offsetLeft:i*40,offsetWidth:40,focus:()=>focus.push(i)}));
        const choices=()=>nodes(c.render(),withClass('item')).map(n=>n.props);
        assert.deepEqual(choices().map(p=>p.tabindex),[0,-1,-1]);assert.equal(choices()[1]['aria-disabled'],'true');
        choices()[0].onKeyDown(key('ArrowRight'));assert.deepEqual(legacy,[2]);assert.deepEqual(focus,[2]);assert.equal(c.value,controlled?0:2);
        assert.equal(choices()[controlled?0:2]['aria-checked'],'true');
        c.disabled=true;assert.deepEqual(choices().map(p=>p.tabindex),[-1,-1,-1]);choices()[0].onKeyDown(key('Enter'));assert.deepEqual(legacy,[2]);
    }
});
test('Native Radio naming goes to the real field; group navigation has one stop and never invents submission names',()=>{
    const {syncRadioTabStops,radioGroupKey}=source('radioFocus',id=>source(id.slice(2)));
    const group={};const other={};const selected=[];const entries=[0,1,2,3].map(i=>{
        const input={tabIndex:0,disabled:i===1,matches:()=>i===1,focus:()=>selected.push(['focus',i]),click:()=>selected.push(['click',i])};
        return {checked:i===0,disabled:i===1,closest:()=>i===3?other:group,querySelector:()=>input,input};
    });group.querySelectorAll=()=>entries;
    syncRadioTabStops(group);assert.deepEqual(entries.map(e=>e.input.tabIndex),[0,-1,-1,0]);
    const e=key('ArrowRight',entries[0].input);radioGroupKey(group,e);assert.ok(e.prevented);assert.deepEqual(selected,[['focus',2],['click',2]]);
    const c=component('radio-group/radio','EUIRadio');c.hostEl.attributes=[{name:'name',value:'choice'},{name:'aria-label',value:'Option A'}];
    let native=nodes(c.render(),n=>n.tag==='input')[0].props;assert.equal(native.name,'choice');assert.equal(native['aria-label'],'Option A');
    c.hostEl.attributes=[];native=nodes(c.render(),n=>n.tag==='input')[0].props;assert.equal(native.name,undefined);
});
test('Checkbox repeated activation does not cycle value again; focus indicators are source-owned',()=>{
    const c=component('checkbox','EUICheckbox');c.componentWillLoad();const initial=c.value;c.valueChange={emit(){}};c.hostEl.dispatchEvent=()=>true;
    const e=key(' ');e.repeat=true;nodes(c.render(),n=>n.tag==='label')[0].props.onKeyDown(e);assert.ok(e.prevented);assert.equal(c.value,initial);
    for(const [f,property] of [['slider/slider','background-color'],['toggle/toggle','background-color'],['radio-group/radio','border-color'],['checkbox/checkbox','border-color'],['button/button','border-color']]) {
        const css=readFileSync(join(root,'src/components',f+'.scss'),'utf8');
        assert.match(css,new RegExp('focus-visible[^{}]*\\{[^{}]*'+property+':'));
        assert.match(css,/forced-colors: active/);
    }
});
test('Side Nav reserves stable expanded group width during animation and keeps all labels on one line',()=>{
    const css=readFileSync(join(root,'src/components/side-nav/side-nav.scss'),'utf8');
    assert.match(css,/width: max\(0px, calc\(min\(var\(--snv-expanded-width\), var\(--snv-available-width\)\) - var\(--snv-panel-edges\)\)\);/);
    assert.match(css,/white-space: nowrap;/);assert.match(css,/text-overflow: ellipsis;/);assert.doesNotMatch(css,/overflow-wrap: anywhere|white-space: normal/);
});
