import { registerNative } from '../../framework/native-fixture.mjs';
import { supportingProps } from './compiled-plan.mjs';
import { withDeadline,waitForCondition } from '../deadline.mjs';
const assert=(condition,label)=>{if(!condition)throw Error(label);};
const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
// Search rendered light DOM and open shadow roots, including nested editors.
function find(host,selector){
  if(host.shadowRoot){const match=host.shadowRoot.querySelector(selector);if(match)return match;}
  const match=host.querySelector(selector);if(match)return match;
  for(const node of [...host.querySelectorAll('*'),...(host.shadowRoot?.querySelectorAll('*')??[])]){
    const inner=node.shadowRoot?.querySelector(selector);if(inner)return inner;
  }
  return null;
}
function construct(node,data){
  const el=document.createElement(node.tag);
  Object.assign(el,data.props);
  for(const [name,value] of Object.entries(node.attrs??{}))el.setAttribute(name,value);
  if(node.text!==undefined)el.textContent=node.text;
  for(const [i,child] of (node.children??[]).entries())el.append(construct(child,data.children[i]));
  return el;
}
function createHost(row,recipes,factories){
  const {tag}=row;
  const host=row.role==='primary'?construct(recipes[tag].node,factories[tag]()):Object.assign(document.createElement(tag),supportingProps(tag));
  if(tag==='eui-card')host.img='/qa/card.svg';
  if(tag==='eui-side-nav')host.styleValue='--eui-qa-panel-style: base';
  // Nonempty initial selections make clearValue an observable domain change.
  if(tag==='eui-auto-complete')host.defaultValue={name:'Berlin'};
  if(tag==='eui-dropdown')host.defaultSelection=host.data[0];
  if(tag==='eui-chips')host.defaultValue=[host.data[0]];
  const supplied=[];
  for(const name of row.slots){
    // RadioGroup must receive a real radio, not an arbitrary sentinel child.
    let child=tag==='eui-radio-group'?host.querySelector('eui-radio'):document.createElement('span');
    assert(child,`${tag}: slot child missing`);
    if(tag!=='eui-radio-group'){
      child.textContent=`QA slot ${name||'default'}`;
      if(name)child.slot=name;
      if(tag==='eui-side-nav')child.className='text';
      host.append(child);
    }
    supplied.push({name,child});
  }
  return {host,supplied};
}
async function rendered(host,row){
  if(typeof host.componentOnReady==='function')await withDeadline(()=>host.componentOnReady(),`${row.tag} componentOnReady`,10000);
  await waitForCondition(()=>!!find(host,row.selector),`${row.tag} rendered ${row.selector}`);
  await settle();
}
// Inline declarations on a host belong to that host, not its rendered VDOM.
const hostStyleKey='--eui-qa-host-only';
function assertHostStyle(host,value){
  assert(host.style.getPropertyValue(hostStyleKey).trim()===value,`${host.localName}: host style retained`);
  const inspect=root=>{
    for(const node of root.querySelectorAll('*')){
      assert(!node.style?.getPropertyValue(hostStyleKey),`${host.localName}: host CSS copied to ${node.localName}`);
      if(node.shadowRoot)inspect(node.shadowRoot);
    }
  };
  inspect(host);if(host.shadowRoot)inspect(host.shadowRoot);
}
function slotPlaced(host,target,child){
  const outlet=find(host,target);
  return !!outlet&&(outlet.localName==='slot'?outlet.assignedNodes({flatten:true}).includes(child):outlet.contains(child));
}
// The first measurement writes a real style attribute onto the host. Test
// that subsequent VDOM updates do not forward its raw string into Stencil.
async function sideNavStyles(host,seed){
  const panel=find(host,'.snv');
  const rail=()=>host.style.getPropertyValue('--snv-rail-width');
  const panelValue=key=>panel.style.getPropertyValue(key).trim();
  await waitForCondition(()=>!!rail(),'Side Nav measured host rail width');
  assert(panelValue('--eui-qa-panel-style')==='base','Side Nav initial styleValue');
  host.style.setProperty('--eui-qa-host-style','host-only');
  host.nativeAttrs={...seed,'data-eui-compiled-probe':'styled',style:'--eui-qa-panel-style: string'};
  await waitForCondition(()=>panel.dataset.euiCompiledProbe==='styled'&&panelValue('--eui-qa-panel-style')==='string','Side Nav explicit CSS string update');
  host.nativeAttrs={...seed,'data-eui-compiled-probe':'object',style:{'--eui-qa-panel-style':'object'}};
  await waitForCondition(()=>panel.dataset.euiCompiledProbe==='object'&&panelValue('--eui-qa-panel-style')==='object','Side Nav explicit CSS object update');
  host.nativeAttrs={...seed,'data-eui-compiled-probe':'after'};
  await waitForCondition(()=>panel.dataset.euiCompiledProbe==='after'&&panelValue('--eui-qa-panel-style')==='base','Side Nav styleValue restored');
  assert(rail()&&host.style.getPropertyValue('--eui-qa-host-style').trim()==='host-only'&&!panelValue('--snv-rail-width')&&!panelValue('--eui-qa-host-style'),'Side Nav host styles stay on the host');
}
async function behavioral(host,row){
  const events=[],methods=[];
  const cases={
    'eui-calendar-navigator':['dateChange','.next-button'],
    'eui-year-card':['monthClick','.months-grid [role="button"]'],
    'eui-month-card':['dayClick','.days-grid [role="button"]']
  };
  if(cases[row.tag]){
    const [name,selector]=cases[row.tag];let emitted=[];
    host.addEventListener(name,event=>{if(event.target===host)emitted.push(event);});
    const target=find(host,selector);assert(target,`${row.tag} event target ${selector}`);
    target.click();await waitForCondition(()=>emitted.length>0,`${row.tag} ${name}`);await settle();
    assert(emitted.length===1&&emitted[0].detail instanceof Date&&Number.isFinite(+emitted[0].detail)&&emitted[0].bubbles&&emitted[0].composed,`${row.tag} ${name} payload/propagation`);
    events.push(name);
  }
  if(row.tag==='eui-input'||row.tag==='eui-textarea'){
    // Input example is controlled; explicitly accept its clear request.
    host.addEventListener('valueChange',e=>{if(e.target===host)host.value=e.detail;});
    host.value='QA value';
    await waitForCondition(()=>find(host,row.selector)?.value==='QA value',`${row.tag} accepted write`);
    const validation=await withDeadline(()=>host.validate(),`${row.tag} validate`,5000);
    assert(validation?.valid===true,`${row.tag} validate`);methods.push('validate');
    await withDeadline(()=>host.setFocus(),`${row.tag} setFocus`,5000);
    assert(document.activeElement===find(host,row.selector),`${row.tag} focus`);methods.push('setFocus');
    await withDeadline(()=>host.clearValue(),`${row.tag} clearValue`,5000);
    await waitForCondition(()=>host.value===''&&find(host,row.selector)?.value==='',`${row.tag} clear value`);methods.push('clearValue');
  }
  if(row.popupTarget){
    const popup=()=>document.querySelector(row.popupTarget);
    const opened=()=>{const el=popup();return !!el&&el.parentElement===document.body&&getComputedStyle(el).visibility==='visible'&&!el.inert;};
    const closed=()=>{const el=popup();return row.tag==='eui-datepicker'?!!el&&host.contains(el)&&getComputedStyle(el).display==='none'&&el.inert:!el;};
    const invoke=name=>withDeadline(()=>host[name](),`${row.tag} ${name}`,10000);
    if(row.tag!=='eui-color-picker'){
      await invoke('setFocus');assert(document.activeElement===find(host,'input'),`${row.tag} focus`);methods.push('setFocus');
    }
    await invoke('open');await waitForCondition(opened,`${row.tag} visible popup`);methods.push('open');
    await invoke('close');await waitForCondition(closed,`${row.tag} closed popup`);methods.push('close');
    if(row.tag!=='eui-color-picker'){
      const changes=[];host.addEventListener('valueChange',e=>{if(e.target===host)changes.push(e.detail);});
      await invoke('clearValue');await waitForCondition(()=>find(host,'input')?.value===''&&changes.length>0,`${row.tag} clear selection`);await settle();
      assert(changes.length===1&&(row.tag==='eui-chips'?Array.isArray(changes[0])&&changes[0].length===0:changes[0]===null),`${row.tag} clear domain event`);
      if(row.tag==='eui-chips')assert(!host.querySelector('.chips-box .chip'),'Chips selection removed');
      methods.push('clearValue');events.push('valueChange');
    }
    // Leave the popup visibly open; the caller must remove the owner and
    // demonstrate that the real detached DOM is gone, not just the host.
    await invoke('open');await waitForCondition(opened,`${row.tag} reopen before disconnect`);
  }
  if(row.tag==='eui-icon'){
    const old=find(host,'svg path').getAttribute('d');host.name='user';host.type='solid';
    await waitForCondition(()=>find(host,'.icon-solid svg path')?.getAttribute('d')&&find(host,'.icon-solid svg path').getAttribute('d')!==old,'Icon lazy artwork replacement');
  }
  if(row.tag==='eui-year'){
    assert(host.querySelectorAll('.month-box').length===12,'Year twelve month boxes');host.year=2027;
    await waitForCondition(()=>[...host.querySelectorAll('eui-month-card')].length===12&&[...host.querySelectorAll('eui-month-card')].every(c=>c.year===2027),'Year child property update');
  }
  return {events,methods};
}
export async function runCompiledContracts(mode,plan,recipes,factories){
  const main=document.querySelector('main'),rows=[];let stage='registration',registered=0;
  try{
    registered=await registerNative(mode,plan.map(r=>r.tag),customElements,path=>import(path),window);
    for(const row of plan){
      let host;const result={tag:row.tag,passed:false,properties:[],methods:[],slots:[],eventProbes:[],methodProbes:[],propertyUpdate:false,hostStyleProbe:false,removed:false,remounted:false,popupCleanup:row.popupTarget?false:null};rows.push(result);
      try{
        stage=`${row.tag}: initial render`;
        const fixture=createHost(row,recipes,factories);host=fixture.host;
        const seed={...(host.nativeAttrs??{})};host.nativeAttrs={...seed,'data-eui-compiled-probe':'before'};
        host.style.setProperty(hostStyleKey,'initial');
        if(row.tag==='eui-chips'||row.tag==='eui-dropdown'){host.style.display='block';host.style.width='360px';}
        main.append(host);await rendered(host,row);
        assertHostStyle(host,'initial');
        await waitForCondition(()=>!!find(host,'[data-eui-compiled-probe="before"]'),`${row.tag} initial nativeAttrs forwarding`);
        stage=`${row.tag}: public surface`;
        for(const name of row.props){assert(name in host,`${row.tag}.${name} missing property`);result.properties.push(name);}
        for(const name of row.methods){assert(typeof host[name]==='function',`${row.tag}.${name} missing method`);result.methods.push(name);}
        for(const {name,child} of fixture.supplied){await waitForCondition(()=>slotPlaced(host,row.slotTargets[name],child),`${row.tag} slot ${name||'default'}`);result.slots.push(name);}
        stage=`${row.tag}: rendered property update`;
        if(row.tag==='eui-side-nav')await waitForCondition(()=>!!host.style.getPropertyValue('--snv-rail-width'),'Side Nav measured before nativeAttrs replacement');
        host.style.setProperty(hostStyleKey,'updated');
        host.nativeAttrs={...seed,'data-eui-compiled-probe':'after'};
        await waitForCondition(()=>!!find(host,'[data-eui-compiled-probe="after"]')&&!find(host,'[data-eui-compiled-probe="before"]'),`${row.tag} nativeAttrs replacement`);result.propertyUpdate=true;
        assertHostStyle(host,'updated');
        if(row.tag==='eui-chips'||row.tag==='eui-dropdown')assert(host.style.width==='360px'&&host.style.display==='block',`${row.tag}: styled host geometry retained`);
        result.hostStyleProbe=true;
        if(row.tag==='eui-side-nav'){stage=`${row.tag}: measured host and panel styles`;await sideNavStyles(host,seed);result.styleProbe=true;}
        stage=`${row.tag}: representative behavior`;
        const probes=await behavioral(host,row);result.eventProbes=probes.events;result.methodProbes=probes.methods;
        stage=`${row.tag}: remove and fresh remount`;
        host.remove();await settle();assert(!host.isConnected&&main.childElementCount===0,`${row.tag} removal`);result.removed=true;
        if(row.popupTarget){await waitForCondition(()=>!document.querySelector(row.popupTarget),`${row.tag} detached popup cleanup`);result.popupCleanup=true;}
        host=createHost(row,recipes,factories).host;main.append(host);await rendered(host,row);result.remounted=true;result.passed=true;
      }catch(error){result.error=String(error.message??error);result.stage=stage;}
      finally{host?.remove();await settle();}
      // Continue independent rows after a normal assertion failure so one
      // broken component does not hide every later result. Abort if isolation
      // was lost, instead of attributing leaked DOM to the next component.
      const leaked=plan.filter(r=>r.popupTarget&&document.querySelector(r.popupTarget)).map(r=>r.tag);
      if(main.childElementCount||leaked.length)throw Error(`Fixture isolation lost after ${row.tag}: ${leaked.join(', ')}`);
      if(rows.filter(r=>!r.passed).length>=5)throw Error('Stopped after five component failures; remaining rows not executed');
    }
    const failures=rows.filter(r=>!r.passed);
    return {mode,registered,passed:!failures.length,rows,...(failures.length?{stage:'component matrix',error:failures.map(r=>`${r.tag}: ${r.error}`).join('; ')}:{})};
  }catch(error){return {mode,registered,passed:false,rows,stage,error:String(error.message??error)};}
}
