// Page-side fixture. Actual hover and keyboard actions are supplied by the runner.
import {registerNative} from '../framework/native-fixture.mjs';
import {waitForCondition,withDeadline} from './deadline.mjs';
const assert=(x,label)=>{if(!x)throw Error(label);};
const $=s=>document.querySelector(s);
const settle=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
const visible=el=>!!el&&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0&&getComputedStyle(el).visibility==='visible';
const until=(fn,label)=>waitForCondition(fn,label);
const add=(p,tag,props={},text)=>{const el=document.createElement(tag);Object.assign(el,props);if(text!==undefined)el.textContent=text;p.append(el);return el;};
export async function loadVisualFonts(){
  for(const [family,text] of [['Hubot Sans','Ensemble']]){
    const loaded=await document.fonts.load(`400 14px "${family}"`,text);
    assert(loaded.length>0&&loaded.every(face=>face.status==='loaded'),`Font not loaded: ${family}`);
  }
  await document.fonts.ready;
  assert(![...document.fonts].some(face=>face.family.replace(/[\"']/g,'')==='Yekan Bakh'),'Unexpected bundled Yekan Bakh face');
  return ['Hubot Sans'];
}
export async function mountVisual({mode,profile,scene},tags){
  document.documentElement.dir=profile.direction;document.documentElement.dataset.euiScheme=profile.scheme;
  const registered=await registerNative(mode,tags,customElements,p=>import(p),window);
  await loadVisualFonts();
  const main=$('main');add(main,'h1',{},scene.id.replaceAll('-',' '));
  const panel=add(main,'section'),id=scene.id;
  if(id==='text-controls'){
    add(panel,'eui-input',{defaultValue:'Ada Lovelace',valueMode:'uncontrolled'});
    add(panel,'eui-input',{defaultValue:'Readonly',readonly:true});
    add(panel,'eui-input',{defaultValue:'Disabled',disabled:true});
    add(panel,'eui-textarea',{defaultValue:'A long note about the workspace. '.repeat(9)+'\nA second line of text. آزمایش',valueMode:'uncontrolled'});
    add(panel,'eui-button',{},'Save');add(panel,'eui-button',{disabled:true},'Disabled');
    await until(()=>document.querySelectorAll('eui-input input').length===3&&$('eui-textarea textarea')?.value.includes('second line')&&document.querySelectorAll('eui-button button').length===2,'Rendered text controls');
    const frame=$('eui-textarea .textarea');frame.style.height='160px';
  }else if(id==='stepper'){
    add(panel,'eui-stepper',{steps:['Start','Review','Finish'],defaultValue:1,valueMode:'uncontrolled'});
    await until(()=>document.querySelectorAll('eui-stepper .step').length===3,'Stepper steps');
  }else if(id==='chips-menu'){
    add(panel,'eui-chips',{data:['One','Two','Three'],defaultValue:['One','Two','Three']});
    await until(()=>visible($('eui-chips .counter'))&&!!$('eui-chips .chips-box .chip > eui-icon svg'),'Chips preview artwork');
  }else if(id==='datepicker-hover'){
    add(panel,'eui-datepicker',{defaultSelection:new Date(2024,1,8)});
    await until(()=>visible($('eui-datepicker eui-input .menu-opener'))&&!!$('.eui-datepicker-menu'),'Datepicker editor and popup');
  }else if(id.startsWith('calendar-')){
    const view=id.slice(9);
    add(panel,'eui-calendar',{selectedDate:new Date(2024,1,8),calendarViewMode:view,calendarEvents:[{title:'QA meeting',startDate:new Date(2024,1,8,10),dueDate:new Date(2024,1,8,11)},{title:'QA next day',startDate:new Date(2024,1,9,12),dueDate:new Date(2024,1,9,13)}]});
    await until(()=>document.querySelectorAll(`eui-${view}-view .event-title`).length===(view==='day'?1:2)&&!!$('.previous-button eui-icon svg')&&!!$('.next-button eui-icon svg'),'Calendar events and arrows');
  }else if(id.startsWith('side-nav-')){
    const host=add(panel,'eui-side-nav',{size:'full',mode:'start',direction:profile.direction});Object.assign(host.style,{height:'300px',display:'block',justifySelf:'start'});
    const region=document.createElement('div');region.slot='top';const link=add(region,'a');link.className='item';link.href='#overview';add(link,'eui-icon',{name:'home'});const text=add(link,'span',{},'A long navigation label for the QA workspace');text.className='text';host.append(region);
    await until(()=>!!host.style.getPropertyValue('--snv-rail-width')&&!!host.querySelector('eui-icon svg')&&getComputedStyle($('.snv .text')).opacity==='0','Side Nav measured rail');
    window.qaVisualRail=$('.snv').getBoundingClientRect().width;
  }else throw Error(`Unknown visual scene ${id}`);
  await loadVisualFonts();await settle();return registered;
}
export function popupReady(id){
  const popup=$(id==='chips-menu'?'.eui-chips-selected-menu':'.eui-datepicker-menu');
  return visible(popup)&&popup.parentElement===document.body&&!popup.inert&&(id==='chips-menu'?popup.querySelectorAll('.chip > eui-icon svg').length===3:!!popup.querySelector('.day-cell.is-current'));
}
async function freezeNavMidpoint(){
  const nav=$('.snv');
  const animations=nav.getAnimations({subtree:true});
  const width=animations.find(a=>a.transitionProperty==='width');
  assert(width,'Missing real Side Nav width transition');
  // Seek the real CSS transitions to 50% of their own duration; no layout overrides.
  const paused=[];for(const a of animations){const duration=a.effect?.getComputedTiming().duration;if(typeof duration==='number'&&Number.isFinite(duration)&&duration>0){a.pause();a.currentTime=duration/2;paused.push(a);}}
  await Promise.all(paused.map(a=>a.ready));
  await settle();
  return {widthTransition:true,duration:width.effect.getComputedTiming().duration};
}
export function armNavMidpoint(){
  const nav=$('.snv');window.qaVisualMidpoint=null;
  const run=event=>{
    if(event.target!==nav||event.propertyName!=='width')return;
    nav.removeEventListener('transitionrun',run);
    freezeNavMidpoint().then(value=>{window.qaVisualMidpoint=value;},error=>{window.qaVisualMidpoint={error:error.message};});
  };
  nav.addEventListener('transitionrun',run);
}
export async function checkVisual(scene){
  const checks=[],details={};const id=scene.id;
  const check=(name,condition)=>{assert(condition,name);checks.push(name);};
  const bounds=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
  const withinViewport=r=>r.width>0&&r.height>0&&r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;
  if(id==='text-controls'){
    const inputs=[...document.querySelectorAll('eui-input input')],buttons=[...document.querySelectorAll('eui-button button')];
    check('text-controls',inputs.length===3&&inputs[0].value==='Ada Lovelace'&&inputs[1].readOnly&&inputs[2].disabled&&buttons.length===2&&buttons[1].disabled);
    const frame=$('eui-textarea .textarea'),editor=$('eui-textarea textarea');details.textarea={frame:bounds(frame),scrollWidth:frame.scrollWidth,clientWidth:frame.clientWidth,editorScrollWidth:editor.scrollWidth,editorClientWidth:editor.clientWidth};
    check('textarea-layout',getComputedStyle(frame).resize==='vertical'&&getComputedStyle(frame).transitionProperty==='none'&&frame.scrollWidth<=frame.clientWidth+1&&editor.scrollWidth<=editor.clientWidth+1&&withinViewport(bounds(frame)));
    check('keyboard-focus',document.activeElement===inputs[0]&&inputs[0].matches(':focus-visible'));
  }else if(id==='stepper'){
    const el=$('eui-stepper .stp');details.stepper={scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};
    check('stepper-fit',el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1&&withinViewport(bounds(el))&&!!el.querySelector('[aria-current=step]'));
  }else if(id==='chips-menu'){
    const popup=$('.eui-chips-selected-menu');check('chips-menu',popupReady(id)&&withinViewport(bounds(popup)));
    const preview=$('eui-chips .chips-box .chip > eui-icon svg'),menu=[...popup.querySelectorAll('.chip > eui-icon svg')];const shape=el=>[el.querySelector('path').getAttribute('d'),Math.round(el.getBoundingClientRect().width*100),Math.round(el.getBoundingClientRect().height*100)];
    details.chipArtwork={preview:shape(preview),menu:menu.map(shape)};
    check('chip-artwork',menu.length===3&&shape(preview)[1]>0&&menu.every(el=>JSON.stringify(shape(el))===JSON.stringify(shape(preview))));
  }else if(id==='datepicker-hover'){
    const popup=$('.eui-datepicker-menu'),day=[...popup.querySelectorAll('.day-cell.is-current')].find(el=>el.textContent.trim()==='9');
    check('datepicker-popup',popupReady(id)&&withinViewport(bounds(popup)));
    check('day-hover',!!day&&day.matches(':hover'));
  }else if(id.startsWith('calendar-')){
    const view=id.slice(9),titles=[...document.querySelectorAll(`eui-${view}-view .event-title`)].map(el=>el.textContent.trim()).sort();
    check('calendar-events',JSON.stringify(titles)===JSON.stringify(view==='day'?['QA meeting']:['QA meeting','QA next day']));
    const arrows=['.previous-button eui-icon svg','.next-button eui-icon svg'].map(s=>bounds($(s)));details.arrows=arrows;
    check('calendar-arrows',arrows.every(r=>r.width>0&&r.height>0)&&Math.abs(arrows[0].width-arrows[1].width)<.1&&Math.abs(arrows[0].height-arrows[1].height)<.1);
  }else{
    const p=$('.snv'),t=p.querySelector('.text'),r=bounds(p),opacity=Number(getComputedStyle(t).opacity),rail=window.qaVisualRail;
    details.nav={rail,width:r.width,opacity,scrollHeight:p.scrollHeight,clientHeight:p.clientHeight,overflowX:getComputedStyle(p).overflowX};
    check('nav-layout',withinViewport(r)&&getComputedStyle(t).whiteSpace==='nowrap'&&p.scrollHeight<=p.clientHeight+1&&getComputedStyle(p).overflowX==='hidden');
    if(id==='side-nav-collapsed')check('nav-collapsed',Math.abs(r.width-rail)<=1&&opacity===0);
    else if(id==='side-nav-midpoint'){details.midpoint=window.qaVisualMidpoint;check('nav-midpoint',window.qaVisualMidpoint?.widthTransition===true&&r.width>rail+1&&p.getAnimations().some(a=>a.transitionProperty==='width'&&a.playState==='paused'));}
    else check('nav-expanded',r.width>rail+10&&opacity===1);
  }
  await withDeadline(loadVisualFonts,'Visual fonts',10000);await settle();return {checks,details};
}
