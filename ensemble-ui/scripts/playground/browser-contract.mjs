// Run inside the actual playground page. Shared by the local Puppeteer gate.
export async function runBrowserContracts() {
  const $=id=>document.getElementById(id),checks=[];
  const assert=(condition,label)=>{if(!condition)throw Error(label);};
  const wait=async(predicate,label)=>{const end=performance.now()+20000;while(!predicate()){if(performance.now()>end)throw Error(`Timed out: ${label} (${ $('status').textContent }; ${$('error').textContent})`);await new Promise(r=>setTimeout(r,25));}};
  const settle=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const ready=tag=>wait(()=>$('status').textContent===`Ready · ${tag}`,tag);
  const change=(el,value)=>{if(el.type==='checkbox')el.checked=value;else el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}));};
  const choose=async tag=>{change($('component'),tag);await ready(tag);await settle();return $('preview').firstElementChild;};
  const field=name=>document.querySelector(`[data-prop="${name}"]`);
  try {
    await ready('eui-button');
    const tags=[...$('component').options].map(o=>o.value);
    assert(tags.length===30,'30 primary components');
    for(const tag of tags){const el=await choose(tag);assert(el.localName===tag&&el.classList.contains('hydrated'),`Hydrated ${tag}`);assert($('properties').querySelector('[data-prop]'),`Controls ${tag}`);for(const f of ['native','react','angular','vue']){change($('framework'),f);assert($('source').textContent.includes(f==='native'?'document.createElement':f==='react'?'@ilecy/ensemble-ui/react':f==='angular'?'@ilecy/ensemble-ui/angular':'@ilecy/ensemble-ui/vue'),`${tag} ${f} source`);}}
    checks.push('30 hydrated primary previews and 120 generated source selections');
    let el=await choose('eui-button');change(field('variant'),'danger');await ready('eui-button');el=$('preview').firstElementChild;assert(el.variant==='danger','Button variant applied');
    change($('slot-0'),'Launch');await ready('eui-button');el=$('preview').firstElementChild;assert(el.textContent.includes('Launch'),'Slot text applied');
    change($('framework'),'native');assert($('source').textContent.includes('"danger"')&&$('source').textContent.includes('"Launch"'),'Edited native code');
    for(const f of ['react','angular','vue']){change($('framework'),f);assert($('source').textContent.includes('"danger"')&&$('source').textContent.includes('Launch'),`Edited ${f} code`);}
    el.querySelector('button').click();assert($('events').textContent.includes('click'),'Native click recorded');
    change(field('disabled'),true);await ready('eui-button');el=$('preview').firstElementChild;assert(el.querySelector('button').disabled,'Disabled runtime button');
    $('reset').click();await ready('eui-button');el=$('preview').firstElementChild;assert(el.variant==='primary'&&!el.disabled&&el.textContent.includes('Save'),'Reset restores initial recipe');
    checks.push('Button enum, slot, code, event, disabled and reset');
    el=await choose('eui-input');const input=el.querySelector('input');assert(input,'Rendered input');input.value='Ada';input.dispatchEvent(new Event('input',{bubbles:true}));await wait(()=>el.value==='Ada','Controlled input accepted');assert(field('value').value==='Ada'&&$('events').textContent.includes('valueChange'),'Controlled value inspector and event');
    checks.push('Controlled input feedback and event log');
    el=await choose('eui-snackbar');const dismiss=el.querySelector('eui-button button');assert(dismiss,'Snackbar dismissal control');dismiss.click();await wait(()=>el.open===false,'Snackbar owner accepted dismissal');assert(field('open').checked===false,'Snackbar state inspector');
    checks.push('Application-owned Snackbar dismissal');
    el=await choose('eui-calendar');assert(el.selectedDate instanceof Date&&el.calendarEvents[0].startDate instanceof Date,'Date objects retained');change(field('selectedDate'),'2027-01-15');await ready('eui-calendar');assert($('preview').firstElementChild.selectedDate.getMonth()===0,'Local date edit');
    checks.push('Calendar date objects and local date edit');
    el=await choose('eui-breadcrumb');const data=field('data');data.value='[{"id":9,"title":"Updated"}]';data.parentElement.querySelector('button').click();await ready('eui-breadcrumb');assert($('preview').firstElementChild.data[0].title==='Updated','Complex array assigned as property');
    data.value='[{"bad":1}]';data.parentElement.querySelector('button').click();assert($('error').textContent.includes('keys'),'Invalid data rejected');
    checks.push('Structured data edit and rejection');
    await choose('eui-button');const token=[...$('token').options].find(o=>o.value.includes('radius'));assert(token,'Registered radius token');change($('token'),token.value);$('token-value').value='12px';$('apply-token').click();assert($('preview').style.getPropertyValue(token.value)==='12px','Scoped override');assert(!document.documentElement.style.getPropertyValue(token.value),'No global token write');$('reset-tokens').click();assert(!$('preview').style.getPropertyValue(token.value),'Token reset');change($('scheme'),'dark');assert(document.documentElement.getAttribute('data-eui-scheme')==='dark','Dark scheme');change($('direction'),'rtl');assert($('preview').dir==='rtl','RTL preview');change($('scheme'),'light');change($('direction'),'ltr');
    checks.push('Scoped theme override/reset, document scheme and RTL');
    await choose('eui-input');const focus=[...$('methods').querySelectorAll('button')].find(x=>x.textContent.startsWith('setFocus('));assert(focus,'Public focus method');focus.click();await wait(()=>$('status').textContent.startsWith('setFocus() resolved'),'Focus method resolved');
    checks.push('Public method invocation');
    $('search').value='calendar';$('search').dispatchEvent(new Event('input',{bubbles:true}));assert([...$('component').options].some(o=>o.value==='eui-calendar')&&[...$('component').options].every(o=>tags.includes(o.value))&&$('component').options.length<tags.length,'Search excludes supporting components');$('search').value='';$('search').dispatchEvent(new Event('input',{bubbles:true}));
    checks.push('Component discovery search');
    return {passed:true,checks};
  }catch(error){return {passed:false,checks,error:error.message};}
}
