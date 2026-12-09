// Node-side Puppeteer workflows. Inputs are sent through browser automation,
// not dispatchEvent/click() in page.evaluate. Setup and observation use DOM APIs.
import {e2ePlan} from './e2e-plan.mjs';
import {withDeadline} from './deadline.mjs';

async function mount(page,id){
  await page.evaluate(id=>{
    const main=document.querySelector('main');
    const add=(parent,tag,props={},attrs={},text)=>{const el=document.createElement(tag);Object.assign(el,props);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(text!==undefined)el.textContent=text;parent.append(el);return el;};
    const log=window.qa={values:[],submissions:[],accept:false,items:[],resets:[],resetClicks:0,trusted:{click:0,key:0,input:0,move:0}};
    for(const [event,key] of [['click','click'],['keydown','key'],['input','input'],['pointermove','move']])document.addEventListener(event,e=>{if(e.isTrusted)log.trusted[key]++;},true);
    main.addEventListener('valueChange',e=>{if(e.target.matches('eui-input,eui-textarea,eui-dropdown,eui-chips,eui-datepicker,eui-tab,eui-paginator,eui-stepper')&&e.target.closest('main'))log.values.push({tag:e.target.localName,detail:e.detail});});
    const form=()=>add(main,'form');
    const button=(p,type,text)=>add(p,'button',{}, {type},text);
    // Keep action targets separate from compound fields and their portals.
    // Observe the native reset action rather than assuming a pointer click reset the form.
    const resetAction=f=>{
      f.style.display='grid';f.style.gap='12px';
      const reset=button(f,'reset','Reset');reset.id='qa-reset';reset.style.justifySelf='start';
      reset.addEventListener('click',e=>{if(e.isTrusted)log.resetClicks++;});
      f.addEventListener('reset',e=>log.resets.push(e));
      return reset;
    };
    if(id==='profile-form'){
      const f=form();const fs=add(f,'fieldset');add(fs,'eui-input',{defaultValue:'',valueMode:'uncontrolled'},{name:'name',required:''});add(fs,'eui-textarea',{defaultValue:'',valueMode:'uncontrolled'},{name:'notes'});
      add(f,'eui-button',{nativeAttrs:{type:'submit'}},{},'Save');button(f,'reset','Reset');
      f.addEventListener('submit',e=>{e.preventDefault();log.submissions.push(Object.fromEntries(new FormData(f)));});
    }else if(id==='controlled-input'){
      const f=form();const host=add(f,'eui-input',{value:'A',valueMode:'controlled'},{name:'controlled'});
      host.addEventListener('valueChange',e=>{if(e.target===host&&log.accept)host.value=e.detail;});
    }else if(id==='dropdown-selection'){
      const f=form();log.items=[{id:1,name:'Alpha'},{id:2,name:'Beta'}];const host=add(f,'eui-dropdown',{data:log.items,displayField:'name',defaultSelection:log.items[0]},{name:'choice'});host.addEventListener('valueChange',e=>{if(e.target===host)log.selected=e.detail;});resetAction(f);const outside=button(main,'button','Outside');outside.id='qa-outside';Object.assign(outside.style, {
    position: 'fixed',
    right: '24px',
    bottom: '24px'
});
    }else if(id==='chips-selection'){
      const f=form();add(f,'eui-chips',{data:['One','Two','Three'],defaultValue:['One','Two','Three']},{name:'tags'});
    }else if(id==='datepicker-selection'){
      const f=form();add(f,'eui-datepicker',{defaultSelection:new Date(2024,1,8)},{name:'date'});resetAction(f);
    }else if(id==='calendar-navigation'){
      add(main,'eui-calendar',{selectedDate:new Date(2024,1,8),calendarViewMode:'month',calendarEvents:[{title:'QA meeting',startDate:new Date(2024,1,8,10),dueDate:new Date(2024,1,8,11)},{title:'QA next day',startDate:new Date(2024,1,9,12),dueDate:new Date(2024,1,9,13)},{title:'QA distant',startDate:new Date(2024,2,20,10),dueDate:new Date(2024,2,20,11)}]});
    }else if(id==='navigation'){
      add(main,'eui-tab',{data:[{title:'Overview'},{title:'Details'},{title:'Settings'}],defaultValue:0,valueMode:'uncontrolled'});
      add(main,'eui-paginator',{totalPages:4,defaultValue:1,valueMode:'uncontrolled'});
      add(main,'eui-stepper',{steps:['Start','Review','Finish'],defaultValue:0,valueMode:'uncontrolled'});
    }else if(id==='side-nav-hover'){
      const make=()=>{const host=document.createElement('eui-side-nav');Object.assign(host,{size:'full',mode:'start'});host.style.height='300px';host.style.display='block';const region=add(host,'div',{}, {slot:'top'});const a=add(region,'a',{}, {class:'item',href:'#overview'});add(a,'eui-icon',{name:'home'});add(a,'span',{}, {class:'text'},'A long navigation label for the QA workspace');main.append(host);return host;};
      log.makeNav=make;make();
    }else throw Error(`Unknown E2E workflow ${id}`);
  },id);
}

export async function runWorkflow(page,id,completed){
  const plan=e2ePlan.find(s=>s.id===id);if(!plan)throw Error(`Unknown workflow ${id}`);
  const check=async(name,condition,...args)=>{
    if(plan.checks[completed.length]!==name)throw Error(`Unexpected checkpoint ${name}`);
    try{const handle=await page.waitForFunction(condition,{timeout:10000,polling:'raf'},...args);await handle.dispose();}catch(error){throw Error(`${id}/${name}: ${error.message}`);}
    completed.push(name);
  };
  const wait=async(condition,...args)=>{const h=await page.waitForFunction(condition,{timeout:10000,polling:'raf'},...args);await h.dispose();};
  const click=async selector=>{await page.waitForSelector(selector,{visible:true,timeout:10000});await page.click(selector);};
  const key=key=>page.keyboard.press(key);
  const settle=()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  await mount(page,id);
  if(id==='profile-form'){
    await check('initial-invalid',()=>!!document.querySelector('eui-input input')?.required&&!!document.querySelector('eui-button button')&&!document.querySelector('form').checkValidity());
    await click('eui-button button');await settle();await check('invalid-submit-blocked',()=>qa.submissions.length===0);
    await click('eui-input input');await page.keyboard.type('Ada');await click('eui-textarea textarea');await page.keyboard.type('Notes');
    await check('typed-values',()=>{const f=document.querySelector('form'),d=new FormData(f);return d.get('name')==='Ada'&&d.get('notes')==='Notes'&&f.checkValidity();});
    await click('eui-button button');await check('valid-submit',()=>qa.submissions.length===1&&qa.submissions[0].name==='Ada'&&qa.submissions[0].notes==='Notes');
    await page.evaluate(()=>{document.querySelector('fieldset').disabled=true;});await check('disabled-omission',()=>!new FormData(document.querySelector('form')).has('name')&&!new FormData(document.querySelector('form')).has('notes'));
    await page.evaluate(()=>{document.querySelector('fieldset').disabled=false;qa.beforeReset=qa.values.length;});await click('button[type=reset]');await settle();
    await check('reset-silent',()=>{const f=document.querySelector('form');return document.querySelector('eui-input input').value===''&&document.querySelector('eui-textarea textarea').value===''&&!f.checkValidity()&&qa.values.length===qa.beforeReset;});
  }else if(id==='controlled-input'){
    await click('eui-input input');await key('End');await page.keyboard.type('B');await settle();
    await check('rejected-request',()=>document.querySelector('eui-input').value==='A'&&document.querySelector('eui-input input').value==='A'&&qa.values.length===1&&qa.values[0].detail==='AB');
    await page.evaluate(()=>qa.accept=true);await key('End');await page.keyboard.type('C');
    await check('accepted-request',()=>document.querySelector('eui-input').value==='AC'&&document.querySelector('eui-input input').value==='AC'&&qa.values.length===2&&qa.values[1].detail==='AC');
    await page.evaluate(()=>{document.querySelector('eui-input').value='External';});await settle();await check('external-write-silent',()=>document.querySelector('eui-input input').value==='External'&&qa.values.length===2);
    await page.evaluate(()=>{document.querySelector('eui-input').readonly=true;});await wait(()=>document.querySelector('eui-input input').readOnly);await click('eui-input input');await key('End');await page.keyboard.type('Z');await settle();await check('readonly-blocked',()=>document.querySelector('eui-input input').value==='External'&&qa.values.length===2);
  }else if(id==='dropdown-selection'){
    await wait(()=>{const f=document.querySelector('form'),reset=document.querySelector('#qa-reset');return reset?.form===f&&document.querySelector('eui-dropdown input')?.value==='Alpha'&&new FormData(f).get('choice')===JSON.stringify(qa.items[0]);});
    await click('eui-dropdown .menu-opener');await check('open-options',()=>document.querySelectorAll('.eui-dropdown-suggestions [role=option]').length===2&&getComputedStyle(document.querySelector('.eui-dropdown-suggestions')).visibility==='visible');
    await key('Escape');await check('escape-closes',()=>!document.querySelector('.eui-dropdown-suggestions')&&qa.values.length===0);
    await click('eui-dropdown .menu-opener');await wait(()=>document.querySelectorAll('.eui-dropdown-suggestions [role=option]').length===2&&getComputedStyle(document.querySelector('.eui-dropdown-suggestions')).visibility==='visible');await click('.eui-dropdown-suggestions [role=option]:nth-child(2)');await check('object-selection',()=>qa.selected===qa.items[1]&&qa.values.filter(v=>v.tag==='eui-dropdown').length===1&&new FormData(document.querySelector('form')).get('choice')===JSON.stringify(qa.items[1])&&!document.querySelector('.eui-dropdown-suggestions'));
    await click('eui-dropdown .menu-opener');await wait(()=>document.querySelector('.eui-dropdown-suggestions')&&getComputedStyle(document.querySelector('.eui-dropdown-suggestions')).visibility==='visible');await click('#qa-outside');await check('outside-closes',()=>!document.querySelector('.eui-dropdown-suggestions'));
    await click('#qa-reset');await settle();await check('reset-silent',()=>qa.resetClicks===1&&qa.resets.length===1&&qa.resets[0].isTrusted&&!qa.resets[0].defaultPrevented&&new FormData(document.querySelector('form')).get('choice')===JSON.stringify(qa.items[0])&&document.querySelector('eui-dropdown input')?.value==='Alpha'&&qa.values.length===1);
  }else if(id==='chips-selection'){
    await check('initial-selection',()=>document.querySelectorAll('eui-chips .chips-box .chip').length>0&&new FormData(document.querySelector('form')).getAll('tags').join(',')==='One,Two,Three');
    await click('eui-chips .counter');await wait(()=>{const p=document.querySelector('.eui-chips-selected-menu');return p&&getComputedStyle(p).visibility==='visible'&&p.querySelector('eui-icon svg');});await click('.eui-chips-selected-menu .chip-container:first-child eui-icon[role=button]');await check('menu-removal',()=>qa.values.length===1&&qa.values[0].detail.join(',')==='Two,Three');
    // Escape from the focused surviving menu item before removing the next chip.
    await key('Escape');await wait(()=>!document.querySelector('.eui-chips-selected-menu'));
    await click('eui-chips .chips-box .chip eui-icon');await check('input-removal',()=>qa.values.length===2&&qa.values[1].detail.join(',')==='Three');
    await check('form-data',()=>new FormData(document.querySelector('form')).getAll('tags').join(',')==='Three');
  }else if(id==='datepicker-selection'){
    const closed=()=>{const p=document.querySelector('.eui-datepicker-menu');return !!p&&!!p.closest('eui-datepicker')&&p.inert&&getComputedStyle(p).display==='none'&&getComputedStyle(p).visibility==='hidden'&&getComputedStyle(p).pointerEvents==='none'&&p.getClientRects().length===0;};
    await check('initial-inert',closed);await click('eui-datepicker eui-input .menu-opener');
    await check('open-visible',()=>{const p=document.querySelector('.eui-datepicker-menu');return p?.parentElement===document.body&&!p.inert&&getComputedStyle(p).visibility==='visible'&&[...p.querySelectorAll('.day-cell.is-current')].some(d=>d.textContent.trim()==='9');});
    const cells=await page.$$('.eui-datepicker-menu .day-cell.is-current');try{const index=await page.evaluate(()=>[...document.querySelectorAll('.eui-datepicker-menu .day-cell.is-current')].findIndex(d=>d.textContent.trim()==='9'));if(index<0)throw Error('Datepicker February 9 target missing');await cells[index].click();}finally{for(const cell of cells)await cell.dispose();}
    await check('date-selected',()=>{const events=qa.values.filter(v=>v.tag==='eui-datepicker'),date=events[0]?.detail;return events.length===1&&date instanceof Date&&date.getFullYear()===2024&&date.getMonth()===1&&date.getDate()===9&&new FormData(document.querySelector('form')).get('date')==='2024-02-09';});
    await wait(closed);await click('eui-datepicker eui-input .menu-opener');await wait(()=>{const p=document.querySelector('.eui-datepicker-menu');return p?.parentElement===document.body&&!p.inert&&getComputedStyle(p).visibility==='visible';});
    // Place focus on the editor before sending a browser keyboard event; this is a focus setup, not a user-driven tab-order assertion.
    await page.focus('eui-datepicker input');await key('Escape');await check('escape-closes',closed);
    await click('#qa-reset');await settle();await check('reset-silent',()=>qa.resetClicks===1&&qa.resets.length===1&&qa.resets[0].isTrusted&&!qa.resets[0].defaultPrevented&&new FormData(document.querySelector('form')).get('date')==='2024-02-08'&&document.querySelector('eui-datepicker input')?.value===new Date(2024,1,8).toDateString()&&qa.values.filter(v=>v.tag==='eui-datepicker').length===1);
  }else if(id==='calendar-navigation'){
    const titles=(selector,expected)=>{const el=document.querySelector(selector);return !!el&&JSON.stringify([...el.querySelectorAll('.event-title')].map(e=>e.textContent.trim()).sort())===JSON.stringify([...expected].sort());};
    await check('month-events',titles,'eui-month-view',['QA meeting','QA next day']);
    const view=async name=>{await click('eui-calendar-header eui-dropdown .menu-opener');await wait(name=>{const popup=document.querySelector('.eui-dropdown-suggestions');return popup&&getComputedStyle(popup).visibility==='visible'&&[...popup.querySelectorAll('[role=option]')].some(el=>el.textContent.trim()===name);},name);const index=await page.evaluate(name=>[...document.querySelectorAll('.eui-dropdown-suggestions [role=option]')].findIndex(el=>el.textContent.trim()===name),name);const options=await page.$$('.eui-dropdown-suggestions [role=option]');try{await options[index].click();}finally{for(const o of options)await o.dispose();}};
    await view('week');await check('week-events',titles,'eui-week-view',['QA meeting','QA next day']);await view('day');await check('day-events',titles,'eui-day-view',['QA meeting']);
    await click('eui-calendar-navigator .next-button');await check('next-day-events',titles,'eui-day-view',['QA next day']);await click('eui-calendar-navigator .previous-button');await check('previous-day-events',titles,'eui-day-view',['QA meeting']);
  }else if(id==='navigation'){
    await click('eui-tab [role=tab]:nth-child(2)');await check('tab-pointer',()=>document.querySelectorAll('eui-tab [role=tab]')[1]?.getAttribute('aria-selected')==='true'&&qa.values.some(v=>v.tag==='eui-tab'&&v.detail===1));
    await key('ArrowRight');await key('Enter');await check('tab-keyboard',()=>document.querySelectorAll('eui-tab [role=tab]')[2]?.getAttribute('aria-selected')==='true'&&qa.values.filter(v=>v.tag==='eui-tab').map(v=>v.detail).join(',')==='1,2');
    await click('eui-paginator .next-button');await check('page-next',()=>qa.values.some(v=>v.tag==='eui-paginator'&&v.detail===2)&&document.querySelector('eui-paginator .active')?.textContent.trim()==='2');
    await click('eui-paginator .previous-button');await check('page-previous',()=>qa.values.filter(v=>v.tag==='eui-paginator').map(v=>v.detail).join(',')==='2,1'&&document.querySelector('eui-paginator .active')?.textContent.trim()==='1');
    await click('eui-stepper .step:nth-child(2) .bottom');await check('step-pointer',()=>qa.values.some(v=>v.tag==='eui-stepper'&&v.detail===1)&&document.querySelector('eui-stepper [aria-current=step]')?.textContent.includes('Review'));
    await check('stepper-fit',()=>{const el=document.querySelector('eui-stepper .stp');return el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1;});
  }else if(id==='side-nav-hover'){
    await page.mouse.move(1200,850);await check('collapsed',()=>{const p=document.querySelector('eui-side-nav .snv'),t=p?.querySelector('.text');if(!p||!t||!document.querySelector('eui-side-nav').style.getPropertyValue('--snv-rail-width')||getComputedStyle(t).opacity!=='0')return false;qa.rail=p.getBoundingClientRect().width;return qa.rail>0;});
    await page.hover('eui-side-nav .snv');await check('expanded',()=>{const p=document.querySelector('eui-side-nav .snv');return p.getBoundingClientRect().width>qa.rail+10&&getComputedStyle(p.querySelector('.text')).opacity==='1';});
    await check('single-line',()=>{const p=document.querySelector('eui-side-nav .snv'),t=p.querySelector('.text');return getComputedStyle(t).whiteSpace==='nowrap'&&p.scrollHeight<=p.clientHeight+1&&getComputedStyle(p).overflowX==='hidden';});
    await page.mouse.move(1200,850);await check('collapsed-again',()=>{const p=document.querySelector('eui-side-nav .snv');return Math.abs(p.getBoundingClientRect().width-qa.rail)<=1&&getComputedStyle(p.querySelector('.text')).opacity==='0';});
    await page.evaluate(()=>{document.querySelector('eui-side-nav').remove();qa.makeNav();});await check('remount',()=>document.querySelectorAll('eui-side-nav .snv').length===1&&!!document.querySelector('eui-side-nav').style.getPropertyValue('--snv-rail-width'));
  }
  if(completed.length!==plan.checks.length)throw Error(`${id}: incomplete workflow`);
  return page.evaluate(()=>({...qa.trusted}));
}
export async function executeWorkflow(page,id,completed){return withDeadline(()=>runWorkflow(page,id,completed),`E2E ${id}`,120000);}

// Capture only bounded, fixture-owned data on a failed selection workflow.
// A failed snapshot never replaces the original workflow error or makes it pass.
export async function selectionFailureEvidence(page,id){
  if(!['dropdown-selection','datepicker-selection'].includes(id))return undefined;
  return page.evaluate(id=>{
    const dropdown=id==='dropdown-selection';
    const host=document.querySelector(dropdown?'eui-dropdown':'eui-datepicker');
    const popup=document.querySelector(dropdown?'.eui-dropdown-suggestions':'.eui-datepicker-menu');
    const form=document.querySelector('form'),reset=document.querySelector('#qa-reset'),rect=reset?.getBoundingClientRect();
    const hit=rect&&document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
    const log=window.qa;
    return {formEntries:form?[...new FormData(form)]:[],editor:host?.querySelector('input')?.value??null,defaultSelection:host?.defaultSelection??null,
      values:log?.values.slice(-12)??[],resetClicks:log?.resetClicks??0,resets:log?.resets.map(e=>({trusted:e.isTrusted,cancelled:e.defaultPrevented}))??[],
      resetOwnsForm:!!reset&&reset.form===form,resetHit:hit?{tag:hit.localName,id:hit.id}:null,
      popup:popup?{owned:!!host?.contains(popup),inert:popup.inert,display:getComputedStyle(popup).display,visibility:getComputedStyle(popup).visibility,pointerEvents:getComputedStyle(popup).pointerEvents,rects:popup.getClientRects().length}:null};
  },id);
}
