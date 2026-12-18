import { makeOptions, makeEvents, makeTree } from './fixtures.mjs';

export const scenarios=[{name:'button',size:1},{name:'icons',size:100},
  ...[100,1000].flatMap(size=>[{name:'tree',size},{name:'dropdown',size},{name:'calendar',size}])];
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function settle() {await frame();await frame();}
async function until(predicate,description) {
  const end=performance.now()+30000;
  while(!predicate()) {if(performance.now()>end)throw new Error(`Benchmark timed out: ${description}`);await frame();}
}
async function ready(host) {
  // The outer driver has a hard timeout as a backstop for unresolved hydration.
  await customElements.whenDefined(host.localName);if(typeof host.componentOnReady==='function')await host.componentOnReady();
  // Child hydration may be asynchronous independently of the parent.
  for(let pass=0;pass<10;pass++) {
    const pending=[...host.querySelectorAll('*')].filter(el=>el.localName.startsWith('eui-')&&typeof el.componentOnReady==='function'&&!el.classList.contains('hydrated'));
    if(!pending.length)break;
    await Promise.all(pending.map(async el=>{await customElements.whenDefined(el.localName);await el.componentOnReady();}));
  }
}
export async function runSample(name,size) {
  const root=document.querySelector('main');
  if(root.childElementCount) throw new Error('Fixture not empty');
  const fragment=document.createDocumentFragment();
  const hosts=[];
  const add=(tag,props={},text='')=>{const el=document.createElement(tag);Object.assign(el,props);el.textContent=text;fragment.append(el);hosts.push(el);return el;};
  let host,update,verifyMount,verifyUpdate,close,before;
  switch(name) {
    case 'button':
      host=add('eui-button',{},'Save');verifyMount=()=>!!host.querySelector('button');
      update=()=>{host.disabled=true;};verifyUpdate=()=>host.querySelector('button')?.disabled;break;
    case 'icons':
      for(let i=0;i<size;i++)add('eui-icon',{name:'academic-cap',type:'micro'});
      verifyMount=()=>root.querySelectorAll('svg').length===size;
      update=()=>hosts.forEach(el=>{el.name='archive-box';});verifyUpdate=()=>hosts.every(el=>el.querySelector('svg')&&el.innerHTML!==before.get(el));break;
    case 'tree':
      host=add('eui-tree',{data:makeTree(size),collapse:false});verifyMount=()=>host.querySelectorAll('[role=treeitem]').length===size;
      {const replacement=makeTree(size);replacement[0].Title='Changed node';update=()=>{host.data=replacement;};}
      verifyUpdate=()=>host.querySelector('[role=treeitem]')?.getAttribute('aria-label')==='Changed node';break;
    case 'dropdown':
      host=add('eui-dropdown',{data:makeOptions(size),displayField:'label'});host.style.width='360px';host.style.setProperty('--eui-qa-host-only','performance');verifyMount=()=>!!host.querySelector('input')&&Math.abs(host.getBoundingClientRect().width-360)<1;
      update=()=>host.open();verifyUpdate=()=>{const popup=document.querySelector('.eui-dropdown-suggestions');return !!popup&&popup.querySelectorAll('[role=option]').length===size&&getComputedStyle(popup).visibility==='visible';};
      close=()=>host.close();break;
    case 'calendar':
      host=add('eui-calendar',{selectedDate:new Date(2024,1,15),calendarViewMode:'month',calendarEvents:makeEvents(size)});
      verifyMount=()=>!!host.querySelector('eui-month-view')&&host.querySelectorAll('.event').length===size;
      {const replacement=makeEvents(size);replacement[0].title='Updated event';update=()=>{host.calendarEvents=replacement;};}
      verifyUpdate=()=>host.textContent.includes('Updated event');break;
    default:throw new Error(`Unknown benchmark: ${name}`);
  }
  // No dataset construction or explicit waiting for font downloads in mount measurement.
  const start=performance.now();root.append(fragment);
  try {
    await Promise.all(hosts.map(ready));await until(verifyMount,`${name} mount`);await settle();
    const mountMs=performance.now()-start;
    if(name==='icons')before=new Map(hosts.map(el=>[el,el.innerHTML]));
    const updateStart=performance.now();await update();await until(verifyUpdate,`${name} update`);
    if(name==='dropdown')await Promise.all([...document.querySelectorAll('.eui-dropdown-suggestions eui-icon')].map(ready));
    await settle();
    const updateMs=performance.now()-updateStart;
    return {mountMs,updateMs,documentElements:document.querySelectorAll('*').length,fixtureElements:root.querySelectorAll('*').length};
  } finally {try {if(close)await close();} finally {root.replaceChildren();await settle();}}
}
