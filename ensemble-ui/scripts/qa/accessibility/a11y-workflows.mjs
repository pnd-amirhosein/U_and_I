import assert from 'node:assert/strict';
import {waitForCondition} from '../deadline.mjs';
import {focusStyle,sampleSolidText,checkReflow} from './a11y-fixture.mjs';
import {textContrast} from './a11y-contrast.mjs';
import {inspectReflow} from './a11y-report.mjs';
export async function runA11yWorkflow(page,c,row){
  const id=c.scene.id,forced=c.profile.forcedColors==='active';
  const role=(r,name)=>page.getByRole(r,{name,exact:true});
  const named=async(r,name)=>{const l=role(r,name);await l.waitFor({state:'visible'});assert.equal(await l.count(),1,`Unique ${r}: ${name}`);return l;};
  const check=(name,value)=>{assert.ok(value,name);row.checks.push(name);};
  const wait=async(label,fn)=>waitForCondition(fn,label);
  const focused=async l=>l.evaluate(el=>{const root=el.getRootNode();return root.activeElement===el&&el.matches(':focus-visible');});
  const focus=async l=>wait('Keyboard focus',()=>focused(l));
  const key=k=>page.keyboard.press(k);
  const attr=async(l,k,v)=>wait(`${k}=${v}`,async()=>await l.getAttribute(k)===v);
  const end=await named('button','After controls');let forcedIndicator;
  const outlined=async l=>{const s=await l.evaluate(focusStyle);return s.focusVisible&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2;};
  if(id==='text'){
    const input=await named('textbox','Account name'),readonly=await named('textbox','Readonly name'),disabled=await named('textbox','Disabled name'),notes=await named('textbox','Notes'),save=await named('button','Save');
    check('names-and-states',await readonly.evaluate(el=>el.readOnly)&&await disabled.isDisabled()&&await input.inputValue()==='Ada'&&await notes.inputValue()==='A note');
    const frame=page.locator('eui-input').first().locator('.input');
    const resting=await frame.evaluate(focusStyle);await key('Tab');await focus(input);
    await wait('Input border focus treatment',async()=>{const s=await frame.evaluate(focusStyle);return s.focusWithin&&s.borderColor!==resting.borderColor;});
    const active=await frame.evaluate(focusStyle);row.focus={resting,active};
    for(const l of [readonly,notes,save,end]){await key('Tab');await focus(l);}
    check('forward-tab',true);check('input-focus-style',active.w===resting.w&&active.h===resting.h&&active.borderWidth===resting.borderWidth);
    await key('Shift+Tab');await focus(save);check('reverse-tab',true);forcedIndicator=forced?await outlined(save):undefined;
    await key('Enter');await wait('Trusted button activation',()=>page.evaluate(()=>window.qaA11y.activation===1));check('keyboard-activation',true);
    if(!forced){
      row.contrast=[];for(const [target,l] of [['input',input],['textarea',notes],['button',save]])row.contrast.push(textContrast({target,...await l.evaluate(sampleSolidText)}));
      check('text-contrast',row.contrast.every(s=>s.passed));
    }
  }else if(id==='checkbox'){
    const consent=await named('checkbox','Consent'),disabled=await named('checkbox','Unavailable');
    await attr(consent,'aria-checked','mixed');await attr(disabled,'aria-disabled','true');check('named-mixed-checkbox',true);
    await key('Tab');await focus(consent);check('keyboard-focus',true);forcedIndicator=forced?await outlined(consent):undefined;
    await key('Space');await attr(consent,'aria-checked','true');check('space-checked',true);
    await key('Tab');await focus(end);check('disabled-tab-skip',true);
  }else if(id==='slider'){
    const slider=await named('slider','Volume');await attr(slider,'aria-valuemin','0');await attr(slider,'aria-valuemax','100');await attr(slider,'aria-valuenow','25');check('named-range',true);
    await key('Tab');await focus(slider);check('keyboard-focus',true);forcedIndicator=forced?await outlined(slider):undefined;
    await key(c.profile.direction==='rtl'?'ArrowLeft':'ArrowRight');await attr(slider,'aria-valuenow','26');check('directional-arrow',true);
    await key('End');await attr(slider,'aria-valuenow','100');check('end-max',true);await key('Home');await attr(slider,'aria-valuenow','0');check('home-min',true);await key('Tab');await focus(end);check('tab-exit',true);
  }else if(id==='tabs'){
    const group=await named('tablist','Sections'),one=await named('tab','One'),two=await named('tab','Two');assert.equal(await group.getByRole('tab').count(),2);await attr(one,'aria-selected','true');await attr(two,'aria-selected','false');check('named-tablist',true);
    await key('Tab');await focus(one);assert.equal(await one.evaluate(e=>e.tabIndex),0);assert.equal(await two.evaluate(e=>e.tabIndex),-1);check('roving-entry',true);
    await key(c.profile.direction==='rtl'?'ArrowLeft':'ArrowRight');await focus(two);check('directional-focus',true);forcedIndicator=forced?await outlined(two):undefined;
    await attr(one,'aria-selected','true');await attr(two,'aria-selected','false');check('selection-deferred',true);
    await key('Enter');await attr(two,'aria-selected','true');await attr(one,'aria-selected','false');check('enter-selection',true);await key('Tab');await focus(end);check('tab-exit',true);
  }else if(id==='dropdown'){
    const box=await named('combobox','Country');await attr(box,'aria-expanded','false');assert.equal(await box.inputValue(),'Alpha');check('named-combobox',true);
    const frame=page.locator('eui-dropdown eui-input .input');const resting=await frame.evaluate(focusStyle);await key('Tab');await focus(box);check('keyboard-focus',true);
    if(forced){await wait('Forced dropdown border',async()=>{const s=await frame.evaluate(focusStyle);return s.focusWithin&&s.borderColor!==resting.borderColor;});forcedIndicator=true;}
    await key('ArrowDown');await attr(box,'aria-expanded','true');const list=page.getByRole('listbox');await list.waitFor({state:'visible'});assert.equal(await list.count(),1);assert.equal(await list.getByRole('option').count(),2);assert.ok(await list.getAttribute('id'));assert.equal(await box.getAttribute('aria-controls'),await list.getAttribute('id'));check('arrow-open',true);
    const active=async()=>box.evaluate(el=>{const id=el.getAttribute('aria-activedescendant'),option=id&&document.getElementById(id);return !!option&&option.getAttribute('role')==='option'&&option.closest('[role=listbox]')?.id===el.getAttribute('aria-controls')&&document.activeElement===el&&option.classList.contains('keyboard-active');});
    await wait('Active option and retained editor focus',active);const first=await box.getAttribute('aria-activedescendant');await key('ArrowDown');await wait('Next active option',async()=>await active()&&await box.getAttribute('aria-activedescendant')!==first);check('active-option',true);
    await key('Escape');await attr(box,'aria-expanded','false');await wait('Detached menu removed',async()=>await list.count()===0);assert.equal(await box.getAttribute('aria-controls'),null);assert.equal(await box.getAttribute('aria-activedescendant'),null);check('escape-close',true);await focus(box);check('focus-retained',await box.inputValue()==='Alpha');
    await key('Tab');await focus(end);check('tab-exit',true);
  }
  if(forced){check('forced-colors-active',row.forcedColorsActive);check('forced-focus-indicator',forcedIndicator);}
  row.reflow=await page.evaluate(checkReflow);inspectReflow(row.reflow,c.profile);check('viewport-reflow',true);
  row.trustedKeys=await page.evaluate(()=>window.qaA11y.keys);
}
