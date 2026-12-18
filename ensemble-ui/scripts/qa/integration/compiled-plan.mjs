// Reviewed rendered DOM targets; these are not inferred from tag registration.
export const selectors = {
  'eui-auto-complete':'input','eui-badge':'.bdg','eui-breadcrumb':'[role="navigation"]','eui-button':'button',
  'eui-calendar':'.eui--calendar eui-month-view .days-grid','eui-calendar-header':'.toolbar',
  'eui-calendar-navigator':'.current-value','eui-card':'.crd .image','eui-checkbox':'label[role="checkbox"]',
  'eui-chips':'input','eui-color-picker':'.preview','eui-datepicker':'input','eui-day-view':'.eui--day .days-grid',
  'eui-decade-card':'.decade-grid','eui-dialogue':'.dlg--header','eui-dropdown':'input','eui-empty-state':'.empst .content',
  'eui-feed':'.fd--time-line .title','eui-icon':'svg path','eui-input':'input','eui-knob':'svg .progress',
  'eui-month-card':'.eui--mntcard .days-grid','eui-month-view':'.eui--mnv .days-grid','eui-paginator':'.next-button',
  'eui-progressbar':'.prg--value','eui-radio':'input[type="radio"]','eui-radio-group':'fieldset input[type="radio"]',
  'eui-side-nav':'.snv--top','eui-slider':'[role="slider"]','eui-snackbar':'.snck--visible .message','eui-stat':'.stat--data',
  'eui-stepper':'.step .title','eui-tab':'[role="tab"]','eui-textarea':'textarea','eui-toggle':'[role="radio"]',
  'eui-tree':'[role="treeitem"]','eui-week-view':'.eui--wkv .days-grid','eui-year':'.eui--yrv .month-box eui-month-card .days-grid',
  'eui-year-card':'.months-grid'
};
// Each call returns fresh Date/array values for directly mounted supporting tags.
export function supportingProps(tag) {
  const selectedDate=new Date(2026,11,8), year=2026, month=11;
  const calendarEvents=[{startDate:new Date(2026,11,8,10),dueDate:new Date(2026,11,8,11),title:'Compiled planning'}];
  switch(tag){
    case 'eui-calendar-header':case 'eui-calendar-navigator':return {selectedDate,calendarViewMode:'month'};
    case 'eui-day-view':return {selectedDate,year,month,week:1,day:7,calendarEvents};
    case 'eui-week-view':return {selectedDate,year,month,week:1,calendarEvents};
    case 'eui-month-view':return {selectedDate,year,month,calendarEvents};
    case 'eui-month-card':return {selectedDate,year,month};
    case 'eui-decade-card':case 'eui-year-card':return {selectedDate};
    case 'eui-year':return {year};
    default:throw Error(`Missing supporting fixture: ${tag}`);
  }
}
export const slotTargets={
  'eui-badge':{'':'.bdg'},'eui-button':{'':'button'},'eui-card':{'':'.crd'},
  'eui-checkbox':{'':'label slot'},'eui-dialogue':{body:'.dlg--body',footer:'.dlg--footer'},
  'eui-empty-state':{'':'.empst .content'},'eui-input':{'icon-end':'.icon-bar'},
  'eui-radio':{'':'.content'},'eui-radio-group':{'':'fieldset'},
  'eui-side-nav':{top:'.snv--top',middle:'.snv--middle',bottom:'.snv--bottom'},
  'eui-textarea':{'icon-end':'.icon-bar'}
};
// Explicitly separate emitted-event behavior from mere declaration inventory.
export const popupTargets={
  'eui-auto-complete':'.eui-autocomplete-suggestions','eui-dropdown':'.eui-dropdown-suggestions',
  'eui-chips':'.eui-chips-suggestions','eui-datepicker':'.eui-datepicker-menu','eui-color-picker':'.eui-color-picker-popup'
};
export const eventProbes={'eui-calendar-navigator':['dateChange'],'eui-year-card':['monthClick'],'eui-month-card':['dayClick'],
  ...Object.fromEntries(Object.keys(popupTargets).filter(t=>t!=='eui-color-picker').map(t=>[t,['valueChange']]))};
export const methodProbes={'eui-input':['validate','setFocus','clearValue'],'eui-textarea':['validate','setFocus','clearValue'],
  ...Object.fromEntries(Object.keys(popupTargets).map(t=>[t,t==='eui-color-picker'?['open','close']:['setFocus','open','close','clearValue']]))};
const sorted=a=>[...a].sort();
const same=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
export function makeCompiledPlan(source,catalog,recipes) {
  const tags=source.map(c=>c.tag).sort();
  if(!tags.length||new Set(tags).size!==tags.length||!same(tags,Object.keys(selectors)))throw Error('Compiled selector inventory mismatch');
  if(!same(tags,Object.keys(catalog)))throw Error('Compiled catalog inventory mismatch');
  if(!same(tags.filter(t=>catalog[t].role==='primary'),Object.keys(recipes)))throw Error('Compiled recipe inventory mismatch');
  if(Object.keys(slotTargets).some(t=>!tags.includes(t)))throw Error('Unexpected compiled slot target');
  return tags.map(tag=>{
    const c=source.find(c=>c.tag===tag),role=catalog[tag].role;
    const props=c.members.Prop.map(p=>p.name).sort(),methods=c.members.Method.map(m=>m.name).sort();
    const events=c.members.Event.map(e=>e.documentation.event).sort(),slots=c.slotDocumentation.map(s=>s.name).sort();
    if(!props.includes('nativeAttrs'))throw Error(`${tag}: no nativeAttrs update contract`);
    if(!same(slots,Object.keys(slotTargets[tag]??{})))throw Error(`${tag}: compiled slot target mismatch`);
    if(role==='supporting'&&Object.keys(supportingProps(tag)).some(p=>!props.includes(p)))throw Error(`${tag}: invalid supporting property`);
    if((eventProbes[tag]??[]).some(e=>!events.includes(e))||!same(methodProbes[tag]??[],methods))throw Error(`${tag}: missing or stale runtime probe`);
    return {tag,role,selector:selectors[tag],props,methods,events,slots,slotTargets:slotTargets[tag]??{},eventProbes:eventProbes[tag]??[],methodProbes:methodProbes[tag]??[],popupTarget:popupTargets[tag]??null};
  });
}
