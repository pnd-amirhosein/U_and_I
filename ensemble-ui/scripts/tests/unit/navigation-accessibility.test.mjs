import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass, evaluateSource, root } from '../helpers/component-source.mjs';
import { join } from 'node:path';

const source = name => evaluateSource(join(root, `packages/core/utils/helpers/${name}.ts`), id => source(id.slice(2)));
const { NavigationCells, navigationAction, navigationDate } = source('navigationAccessibility');
const key = (name, target = {}, extra = {}) => ({ key: name, target, currentTarget: target, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, ...extra });
const navNodes = tree => nodes(tree, n => n.props['data-eui-nav-cell'] !== undefined);
const calendar = (folder, name) => component(`calendars/eui-calendar-body/${folder}`, name);
const mockCells = (count, rtl = false) => {
    const focus = [], parent = { children: [] };
    parent.children = Array.from({ length: count }, (_, i) => ({ parentElement: parent, hasAttribute: n => n === 'data-eui-nav-cell', ownerDocument: { defaultView: { getComputedStyle: () => ({ direction: rtl ? 'rtl' : 'ltr' }) } }, tabIndex: -1, focus: () => focus.push(i) }));
    return { cells: parent.children, focus };
};

test('Navigation actions are named, respect disabled states, consume activation once and preserve modified keys', () => {
    let hits = 0;
    const action = navigationAction(() => hits++, 'Next');
    assert.equal(action.role, 'button'); assert.equal(action.tabindex, 0);
    for (const k of ['Enter', ' ']) { const e = key(k); action.onKeyDown(e); assert.equal(e.defaultPrevented, true); }
    for (const opts of [{repeat:true},{isComposing:true},{ctrlKey:true},{shiftKey:true}]) action.onKeyDown(key('Enter', {}, opts));
    assert.equal(hits, 2);
    const disabled = navigationAction(() => hits++, 'Next', true); disabled.onKeyDown(key('Enter'));
    assert.equal(hits, 2); assert.equal(disabled.tabindex, -1); assert.equal(disabled['aria-disabled'], 'true');
});

test('Roving calendar cells use grid column offsets, physical RTL arrows, Home/End and separate selection', () => {
    for (const rtl of [false,true]) {
        const nav = new NavigationCells(), {cells,focus} = mockCells(42, rtl); let chosen = -1;
        nav.start('June', 10, 42);
        const props = i => nav.attributes(i, 7, () => chosen = i, `Day ${i}`);
        assert.equal(props(10).tabindex, 0);
        props(10).onKeyDown(key('ArrowDown',cells[10])); assert.deepEqual(focus,[17]);
        props(17).onKeyDown(key('ArrowRight',cells[17])); const next = rtl ? 16 : 18;
        assert.equal(focus.at(-1), next); assert.equal(props(next).tabindex, 0); assert.equal(chosen, -1);
        props(next).onKeyDown(key('Enter',cells[next])); assert.equal(chosen,next);
        props(next).onKeyDown(key('End',cells[next])); assert.equal(focus.at(-1),41);
        props(41).onKeyDown(key('ArrowRight',cells[41])); assert.equal(focus.at(-1),rtl?40:41);
        nav.start('July',5,42); assert.equal(props(5).tabindex,0);
        nav.start('August',NaN,42); assert.equal(props(0).tabindex,0);
        assert.equal(nav.attributes(5,7,()=>{},'Date',false).tabindex,undefined);
    }
});

test('Tab has one tab stop, manually activates a focused tab and preserves controlled requests', () => {
    for (const controlled of [false,true]) {
        const c = component('tab','EUITab'); c.data=[{title:'One'},{title:'Two'},{Title:'Three'}]; c.value=0; c.valueMode=controlled?'controlled':'uncontrolled'; c.componentWillLoad();
        const changes=[],legacy=[]; c.valueChange={emit:v=>changes.push(v)}; c.itemSelected={emit:v=>legacy.push(v)};
        const {cells,focus}=mockCells(3); const tabs=()=>nodes(c.render(),withClass('tab-item')).map(n=>n.props);
        assert.equal(nodes(c.render(),n=>n.props.role==='tablist').length,1);
        assert.deepEqual(tabs().map(p=>p.tabindex),[0,-1,-1]);
        tabs()[0].onKeyDown(key('ArrowRight',cells[0])); assert.deepEqual(focus,[1]); assert.equal(c.currentTab,0); assert.deepEqual(changes,[]);
        tabs()[1].onKeyDown(key('Enter',cells[1])); assert.deepEqual(changes,[1]); assert.deepEqual(legacy,[1]);
        assert.equal(c.currentTab,controlled?0:1); assert.equal(tabs()[controlled?0:1]['aria-selected'],'true');
        c.readonly=true; tabs()[1].onKeyDown(key('Enter',cells[1])); assert.deepEqual(changes,[1]);
        c.disabled=true; assert.deepEqual(tabs().map(p=>p.tabindex),[-1,-1,-1]);
    }
});

test('Tree exposes hierarchy, hides collapsed branches, skips invisible descendants and uses mirrored expansion keys', () => {
    for(const rtl of [false,true]) {
        const c=component('tree','EUITree'); let actions=0;
        const leaf={Title:'Child',Children:[],Action:()=>actions++}; c.collapse=true; c.data=[{id:'p',Title:'Parent',Children:[leaf]},{Title:'Next'}];
        const focus=[]; c.hostEl.ownerDocument={documentElement:{lang:'en'},defaultView:{getComputedStyle:()=>({direction:rtl?'rtl':'ltr'})}};
        const items=['0','0.0','1'].map(path=>({closest:()=>c.hostEl,getAttribute:()=>path,focus:()=>focus.push(path)})); c.hostEl.querySelectorAll=()=>items;
        const tree=()=>nodes(c.render(),n=>n.props.role==='treeitem'); const group=()=>nodes(c.render(),n=>n.props.role==='group')[0].props;
        const props=()=>tree().map(n=>n.props);
        assert.deepEqual(props().map(p=>p.tabindex),[0,-1,-1]); assert.equal(group().inert,true); assert.equal(group()['aria-hidden'],'true');
        props()[0].onKeyDown(key('ArrowDown',items[0])); assert.equal(focus.at(-1),'1');
        const forward=rtl?'ArrowLeft':'ArrowRight', back=rtl?'ArrowRight':'ArrowLeft';
        props()[0].onKeyDown(key(forward,items[0])); assert.equal(props()[0]['aria-expanded'],'true'); assert.equal(group().inert,undefined);
        props()[0].onKeyDown(key(forward,items[0])); assert.equal(focus.at(-1),'0.0');
        props()[1].onKeyDown(key('Enter',items[1])); assert.equal(actions,1); assert.equal(props()[1]['aria-selected'],'true');
        props()[1].onKeyDown(key(back,items[1])); assert.equal(focus.at(-1),'0');
        props()[0].onKeyDown(key(back,items[0])); assert.equal(group().inert,true); assert.equal(props()[1].tabindex,-1);
        // A nested event must not activate its parent.
        props()[0].onKeyDown(key('Enter',items[0],{target:items[1]})); assert.equal(group().inert,true);
    }
});

test('Breadcrumb, Stepper, Paginator and Side Nav expose named actions, landmarks and current state', () => {
    const b=component('breadcrumb','EUIBreadcrumb'); let clicked=0; b.data=[{id:1,title:'Home',action:()=>clicked++},{id:2,title:'Projects'}];
    const crumbs=nodes(b.render(),withClass('brd--item')); assert.equal(crumbs[1].props['aria-current'],'page'); crumbs[0].props.onKeyDown(key(' '));assert.equal(clicked,1);
    const s=component('stepper','EUIStepper');s.steps=['One','Two'];s.defaultValue=0;s.componentWillLoad(); const values=[];s.stepSelect={emit:v=>values.push(v)};
    const steps=()=>nodes(s.render(),withClass('bottom'));assert.equal(steps()[0].props['aria-current'],'step');steps()[1].props.onKeyDown(key('Enter'));assert.deepEqual(values,[1]);assert.equal(steps()[1].props['aria-current'],'step');s.disabled=true;assert.equal(steps()[1].props.tabindex,-1);
    const p=component('paginator','EUIPaginator');p.totalPages=10;p.defaultCurrentPage=1;p.componentWillLoad();const current=()=>nodes(p.render(),n=>n.props['aria-current']==='page');
    assert.equal(current().length,1); assert.equal(current()[0].props.key,'page-1'); assert.equal(nodes(p.render(),withClass('previous-button'))[0].props['aria-disabled'],'true'); const pages=[];p.valueChange={emit:v=>pages.push(v)};nodes(p.render(),withClass('next-button'))[0].props.onKeyDown(key('Enter'));assert.deepEqual(pages,[2]);
    const side=component('side-nav','EUISidenav');const nav=nodes(side.render(),n=>n.props.role==='navigation')[0];assert.equal(nav.props['aria-label'],'Side navigation');assert.equal(nodes(nav,n=>n.tag==='slot').length,3);
});

test('Calendar cards have full Gregorian date names, selected state and one stop; month/year choices clamp short months', () => {
    const card=calendar('eui-month-card','EUIMonthCard');card.year=2024;card.month=1;card.selectedDate=new Date(2024,1,29);card.componentWillLoad();
    const cells=()=>navNodes(card.render());const selected=cells().find(n=>n.props['aria-pressed']==='true');assert.match(selected.props['aria-label'],/February 29, 2024/);assert.equal(cells().filter(n=>n.props.tabindex===0).length,1);
    const values=[];card.dayClick={emit:v=>values.push(v)};selected.props.onKeyDown(key('Enter')); // target/currentTarget must be same
    assert.equal(values.length,1);card.interactive=false;assert.equal(navNodes(card.render()).length,0);card.onClickEvent(new Date(2024,1,1));assert.equal(values.length,1);
    const year=calendar('eui-year-card','EUIYearCard');year.selectedDate=new Date(2024,0,31);year.componentWillLoad();const months=[];year.monthClick={emit:v=>months.push(v)};navNodes(year.render())[1].props.onKeyDown(key('Enter'));assert.equal(months[0].getMonth(),1);assert.equal(months[0].getDate(),29);
    const decade=calendar('eui-decade-card','EUIDecadeCard');decade.selectedDate=new Date(2024,1,29);decade.componentWillLoad();const years=[];decade.yearClick={emit:v=>years.push(v)};navNodes(decade.render()).find(n=>n.props['aria-label']==='2025').props.onKeyDown(key('Enter'));assert.equal(years[0].getDate(),28);
    assert.match(navigationDate({closest:()=>({getAttribute:()=> 'fa'})},new Date(2024,1,29)),/۲۰۲۴|2024/);
});

test('Calendar Month, Week and Day names include events without altering geometry; interactive propagates to child views', () => {
    const event={title:'Review',startDate:new Date(2026,5,13,9,15),dueDate:new Date(2026,5,13,10,45)};
    for(const [folder,name] of [['eui-calendar-month','EUIMonthView'],['eui-calendar-week','EUIWeekView'],['eui-calendar-day','EUIDayView']]) {
        const c=calendar(folder,name);c.year=2026;c.month=5;c.week=1;c.day=12;c.selectedDate=new Date(2026,5,13);c.calendarEvents=[event];c.componentWillLoad?.();
        const result=nodes(c.render(),n=>n.props.role==='button'&&typeof n.props['aria-label']==='string'&&n.props['aria-label'].includes('Review'));
        assert.equal(result.length,1,folder);assert.match(result[0].props['aria-label'],/09:15am - 10:45am/);
        c.interactive=false;assert.equal(nodes(c.render(),n=>n.props.role==='button').length,0);
    }
    const c=component('calendars/eui-calendar','EUICalendar');c.interactive=false;c.componentWillLoad();for(const view of ['year','month','week','day']){c.currentViewMode=view;const tree=c.render();assert.equal(nodes(tree,n=>n.tag==='eui-calendar-header')[0].props.interactive,false);assert.equal(nodes(tree,n=>['eui-year','eui-month-view','eui-week-view','eui-day-view'].includes(n.tag))[0].props.interactive,false);}
    const nav=calendar('eui-calendar-navigator','EUICalendarNavigator');nav.calendarViewMode='month';nav.selectedDate=new Date(2026,11,31);nav.componentWillLoad();nodes(nav.render(),withClass('next-button'))[0].props.onKeyDown(key('Enter'));assert.equal(nav.currentDate.getMonth(),0);assert.equal(nav.currentDate.getFullYear(),2027);nav.interactive=false;nodes(nav.render(),withClass('next-button'))[0].props.onClick();assert.equal(nav.currentDate.getMonth(),0);
});

test('Datepicker exposes an independent nonmodal dialog, keyboard shortcut, named toolbar and normalized browsing dates', () => {
    const c=component('datepicker','EUIDatepicker');c.date=new Date(2026,11,31);c.componentWillLoad();
    const rendered=()=>c.render();const opener=()=>nodes(rendered(),n=>n.props.name==='calendar')[0].props;
    const dialog=()=>nodes(rendered(),n=>n.props.role==='dialog')[0].props;
    assert.ok(dialog().id);assert.equal(dialog()['aria-modal'],undefined);assert.equal(opener()['aria-expanded'],'false');assert.equal(opener()['aria-haspopup'],'dialog');
    let opened=0;c.openCloseDatepicker=()=>{opened++;}; const shortcut=key('ArrowDown',{}, {altKey:true});c.onFieldKey(shortcut);assert.equal(opened,1);assert.equal(shortcut.defaultPrevented,true);
    c.nextMonth();assert.equal(c.currentMonth,0);assert.equal(c.currentYear,2027);c.previousMonth();assert.equal(c.currentMonth,11);assert.equal(c.currentYear,2026);
    c.changeViewToMonth();c.nextYear();assert.equal(nodes(rendered(),n=>n.tag==='eui-year-card')[0].props.selectedDate.getFullYear(),2027);
    c.changeViewToYear();assert.deepEqual(c.currentDecade,[2020,2029]);
    c.changeViewToDay();const selected=[];c.valueChange={emit:v=>selected.push(v)};c.changeDay({detail:new Date(2027,0,1)});assert.deepEqual(selected,[new Date(2027,0,1)]);assert.equal(c.currentMonth,0);
    c.disabled=true;assert.equal(opener().tabindex,-1);c.onFieldKey(key('ArrowDown',{}, {altKey:true}));assert.equal(opened,1);
});

test('Datepicker Escape and boundary Tab return focus, restore portal and cancel positioning without stealing outside focus', () => {
    const c=component('datepicker','EUIDatepicker');const action={};const stops=[{},action];let focus=0,restores=0;
    const target={isConnected:true,focus:()=>focus++};const popup={ownerDocument:{activeElement:action},contains:el=>stops.includes(el),querySelectorAll:()=>stops,style:{}};
    function attach(){c.datepickerEl=popup;c.popupParent={insertBefore:()=>restores++};c.returnTarget=target;c.popupExpanded=true;c.isOpen=true;return c.positionScope.reset();}
    let signal=attach();const esc=key('Escape',action);c.popupKey(esc);assert.equal(esc.defaultPrevented,true);assert.equal(focus,1);assert.equal(restores,1);assert.equal(signal.aborted,true);
    signal=attach();const tab=key('Tab',action);c.popupKey(tab);assert.equal(tab.defaultPrevented,undefined);assert.equal(focus,2);assert.equal(restores,2);assert.equal(signal.aborted,true);
    attach();popup.ownerDocument.activeElement={};c.cleanupDatepicker(true);assert.equal(focus,2);assert.equal(restores,3);
});

test('Datepicker first-position focus prefers the accepted date and never runs after dismissal or outside focus', () => {
    const c=component('datepicker','EUIDatepicker');let selected=0,active=0,toolbar=0;
    const opener={};const chosen={focus:()=>selected++};const current={focus:()=>active++};const central={focus:()=>toolbar++};
    let hasSelection=true;
    const popup={ownerDocument:{activeElement:opener},querySelector:selector=>selector.includes('aria-pressed')?(hasSelection?chosen:null):selector.includes('tabindex')?current:central,contains:el=>el===current};
    c.datepickerEl=popup;c.returnTarget=opener;
    c.focusPopupDate(popup);assert.equal(selected,1);assert.equal(active,0);
    hasSelection=false;c.focusPopupDate(popup);assert.equal(active,1);
    popup.ownerDocument.activeElement={};c.focusPopupDate(popup);assert.equal(active,1);
    popup.ownerDocument.activeElement=current;c.changeViewToMonth();c.componentDidRender();assert.equal(toolbar,1);
    c.datepickerEl=null;popup.ownerDocument.activeElement=opener;c.focusPopupDate(popup);assert.equal(active,1);
});
