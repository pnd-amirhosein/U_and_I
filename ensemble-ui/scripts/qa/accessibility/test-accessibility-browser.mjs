// Run after a fresh npm run build. This exercises the actual lazy Stencil
// loader, not mocked decorators or DOM fixtures assembled from render methods.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const mime = { '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2', '.woff':'font/woff' };
const server = createServer(async (req,res)=>{
  try {
    const path = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if (path === '/') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      res.end('<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/dist/ensemble-ui/ensemble-ui.css"></head><body style="padding:16px"><main></main></body></html>');
      return;
    }
    const file = resolve(root, '.'+path);
    if (![resolve(root,'loader'),resolve(root,'dist')].some(dir=>file.startsWith(dir+sep))) {res.writeHead(404).end();return;}
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(bytes);
  } catch {res.writeHead(404).end();}
});
let browser;
const settle = page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
const entries = page=>page.evaluate(()=>Array.from(new FormData(document.querySelector('#profile')).entries()));
const sortedEntries = values=>values.map(v=>JSON.stringify(v)).sort();
const expected = [['username','Alex'],['notes','Notes'],['country','{"code":"DE","name":"Germany"}'],['suggestion','Alpha'],['tags','one'],['tags','two'],['date','2024-02-29'],['group','a'],['standalone','yes'],['level','0.25'],['mode','1'],['accent','#AABBCC']];
try {
  const { default: puppeteer } = await import('puppeteer'); // existing dev dependency
  await readFile(resolve(root,'loader/index.js'));
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  browser=await puppeteer.launch({headless:true,...(process.env.EUI_BROWSER_EXECUTABLE?{executablePath:process.env.EUI_BROWSER_EXECUTABLE}:{})});
  for(const [dir,scheme] of [['ltr','light'],['rtl','dark'],['ltr','dark'],['rtl','light']]) {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    try {
      await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'load'});
      await page.evaluate(async ({dir,scheme})=>{
        document.documentElement.dir=dir;
        document.documentElement.lang=dir==='rtl'?'fa':'en';
        document.documentElement.setAttribute('data-eui-scheme',scheme);
        const {defineCustomElements}=await import('/loader/index.js');
        await defineCustomElements(window);
        const form=document.createElement('form');form.id='profile';
        const fieldset=document.createElement('fieldset');fieldset.id='fields';form.append(fieldset);
        const add=(tag,id,name,props={},parent=fieldset)=>{
          const el=document.createElement(tag);el.id=id;
          if(name)el.setAttribute('name',name);
          Object.assign(el,props);parent.append(el);return el;
        };
        const country={code:'DE',name:'Germany'};
        add('eui-input','username','username',{defaultValue:'Alex'});
        add('eui-textarea','notes','notes',{defaultValue:'Notes'});
        add('eui-dropdown','country','country',{data:[country],displayField:'name',defaultSelection:country});
        add('eui-auto-complete','suggestion','suggestion',{defaultValue:'Alpha',fetchSuggestions:async()=>[]});
        add('eui-chips','tags','tags',{defaultValue:['one','two'],data:['one','two']});
        add('eui-datepicker','date','date',{defaultSelection:new Date(2024,1,29)});
        add('eui-checkbox','consent','consent',{defaultValue:'partial',required:true});
        const group=add('eui-radio-group','group','group',{defaultValue:'a'});
        add('eui-radio','radio-a','ignored',{value:'a'},group).textContent='First';
        add('eui-radio','radio-b','ignored',{value:'b'},group).textContent='Second';
        add('eui-radio','standalone','standalone',{value:'yes',checked:true}).textContent='Standalone';
        add('eui-slider','level','level',{defaultValue:.25});
        add('eui-toggle','mode','mode',{data:[{text:'One'},{text:'Two'}],defaultValue:1});
        const main=document.querySelector('main');main.append(form);
        add('eui-color-picker','accent','accent',{defaultValue:'#AABBCC',form:'profile'},main);
        add('eui-tab','tabs',null,{data:[{title:'One'},{title:'Two'}],defaultValue:0},main);
        add('eui-snackbar','notice',null,{open:false,dismiss:true,awakeTime:0,message:'Saved'},main);
        const hosts=[...document.querySelectorAll('main *')].filter(el=>el.localName.startsWith('eui-'));
        let timeout;
        try {
          await Promise.race([Promise.all(hosts.map(async el=>{await customElements.whenDefined(el.localName);await el.componentOnReady();})),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Stencil hydration timed out; run a fresh npm run build')),30000);})]);
        } finally {clearTimeout(timeout);}
      },{dir,scheme});
      await page.waitForSelector('#country input');
      await settle(page);
      assert.deepEqual(sortedEntries(await entries(page)),sortedEntries(expected),`${dir}/${scheme}: exact accepted entries (no duplicate drafts or radio children)`);
      // Respect the original border-only design while proving that real focus
      // changes the rendered state without shifting its geometry.
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
      for(const [id,kind] of [['username','input'],['notes','textarea']]) {
        const native=`#${id} ${kind}`, field=`#${id} .${kind}`;
        await page.$eval(native,el=>el.blur());await settle(page);
        const visual=()=>page.$eval(field,el=>{
          const css=getComputedStyle(el), rect=el.getBoundingClientRect();
          return {border:css.borderColor,width:css.borderTopWidth,outline:css.outlineStyle,shadow:css.boxShadow,w:rect.width,h:rect.height};
        });
        const resting=await visual();await page.focus(native);await settle(page);
        const focused=await visual();
        assert.notEqual(focused.border,resting.border,`${kind}: focus changes existing border`);
        assert.equal(focused.outline,'none',`${kind}: no outer focus outline`);
        assert.equal(focused.shadow,resting.shadow,`${kind}: no extra shadow`);
        assert.deepEqual([focused.width,focused.w,focused.h],[resting.width,resting.w,resting.h],`${kind}: no focus layout shift`);
      }

      assert.equal(await page.$eval('#profile',f=>f.checkValidity()),false,'partial required checkbox is invalid');
      await page.$eval('#consent',el=>el.shadowRoot.querySelector('[role=checkbox]').focus());
      await page.keyboard.press('Space');await settle(page);
      assert.equal(await page.$eval('#profile',f=>f.checkValidity()),true,'fully checked required checkbox is valid');
      assert.deepEqual((await entries(page)).filter(e=>e[0]==='consent'),[['consent','true']]);
      await page.focus('#level [role=slider]');await page.keyboard.press('End');await settle(page);
      assert.deepEqual((await entries(page)).filter(e=>e[0]==='level'),[['level','1']]);
      await page.$eval('#fields',el=>el.disabled=true);await settle(page);
      assert.deepEqual(await entries(page),[['accent','#AABBCC']],'disabled fieldset omits owned values, external form retains value');
      await page.$eval('#fields',el=>el.disabled=false);await settle(page);
      await page.$eval('#profile',f=>{f.addEventListener('reset',e=>e.preventDefault(),{once:true});f.reset();});await settle(page);
      assert.deepEqual((await entries(page)).filter(e=>e[0]==='level'),[['level','1']],'canceled reset retains accepted value');
      await page.$eval('#profile',f=>f.reset());await settle(page);
      assert.deepEqual(sortedEntries(await entries(page)),sortedEntries(expected),'reset restores initial accepted defaults');
      assert.equal(await page.$eval('#profile',f=>f.checkValidity()),false);
      const tab='#tabs [role=tab]';
      await page.focus(tab);await page.keyboard.press(dir==='rtl'?'ArrowLeft':'ArrowRight');
      assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Two','roving tab focus');
      assert.deepEqual(await page.$$eval(tab,els=>els.map(e=>e.getAttribute('aria-selected'))),['true','false'],'arrow does not commit tab');
      await page.keyboard.press('Enter');await settle(page);
      assert.deepEqual(await page.$$eval(tab,els=>els.map(e=>e.getAttribute('aria-selected'))),['false','true']);
      // Phase 7.03: replace live navigation data and verify the actual rendered
      // fallback stop, source indices, completion state and circular branch guard.
      await page.$eval('#tabs',el=>{el.data=[null,{title:'Replacement'}];});await settle(page);
      assert.deepEqual(await page.$$eval(tab,els=>els.map(e=>[e.textContent.trim(),e.tabIndex,e.getAttribute('aria-selected')])),[['Replacement',0,'true']]);
      await page.$eval('#tabs',el=>{el.data=[{title:'First'}];});await settle(page);
      assert.deepEqual(await page.$$eval(tab,els=>els.map(e=>[e.tabIndex,e.getAttribute('aria-selected')])),[[0,'false']]);
      await page.evaluate(async()=>{
        const main=document.querySelector('main');
        const add=async(tag,id,props)=>{const el=document.createElement(tag);el.id=id;Object.assign(el,props);main.append(el);await el.componentOnReady();return el;};
        const root={Title:'Root'}, child={Title:'Child'};root.Children=[null,child];child.Children=[root];
        await add('eui-tree','hardening-tree',{data:[root]});
        await add('eui-stepper','hardening-stepper',{steps:['One','Two'],value:1.9,valueMode:'controlled'});
        await add('eui-paginator','hardening-paginator',{totalPages:10,value:9,valueMode:'controlled'});
        await add('eui-breadcrumb','hardening-breadcrumb',{data:[null,{id:1,title:'Home'},null]});
      });await settle(page);
      assert.deepEqual(await page.$$eval('#hardening-tree [role=treeitem]',els=>els.map(e=>e.getAttribute('data-eui-tree-path'))),['0','0.1']);
      assert.equal(await page.$eval('#hardening-stepper [aria-current=step]',e=>e.querySelector('.title').textContent),'Two');
      await page.$eval('#hardening-paginator',el=>{el.totalPages=3;});await settle(page);
      assert.equal(await page.$eval('#hardening-paginator [aria-current=page]',e=>e.textContent.trim()),'3');
      assert.equal(await page.$eval('#hardening-paginator',el=>el.value),9,'controlled page stays parent-owned');
      assert.equal(await page.$eval('#hardening-breadcrumb [aria-current=page]',e=>e.querySelector('.brd--title').textContent),'Home');
      assert.equal(await page.$eval('#notice .snck',el=>el.inert && el.getAttribute('aria-hidden')==='true'),true,'closed Snackbar is inert');
      await page.$eval('#notice',el=>el.open=true);await settle(page);
      await page.waitForFunction(()=>document.querySelector('#notice [role=status]')?.textContent.includes('Saved'));
      // Phase 7.06: manual dismissal remains a consumer-owned request,
      // and changing duration cannot rearm an already dismissed lifetime.
      await page.$eval('#notice',el=>{
        el.dismissRequests=0;el.addEventListener('dismissing',()=>el.dismissRequests++);
        const button=el.querySelector('.dismiss button');button.click();button.click();el.awakeTime=10;
      });
      await settle(page);
      assert.equal(await page.$eval('#notice',el=>el.dismissRequests),1,'Snackbar dismisses once per open lifetime');
      await page.$eval('#notice',el=>{el.open=false;el.awakeTime=0;});await settle(page);
      await page.$eval('#notice',el=>{el.open=true;});await settle(page);
      await page.$eval('#notice .dismiss button',el=>el.click());
      assert.equal(await page.$eval('#notice',el=>el.dismissRequests),2,'Snackbar reopens a fresh dismissal lifetime');
      await page.$eval('#notice',el=>{el.open=false;});await settle(page);
      // Confirm a new color using the real detached editor, then verify its
      // accepted native form value and reopen from that accepted value.
      await page.$eval('#accent',el=>el.open());
      await page.waitForSelector('.eui-color-picker-popup .hex-input input',{visible:true});
      await page.$eval('.eui-color-picker-popup .hex-input input',el=>{
        el.value='#123456';el.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
      });await settle(page);
      await page.$eval('.eui-color-picker-popup .confirm button',el=>el.click());
      await page.waitForFunction(()=>!document.querySelector('.eui-color-picker-popup'));
      assert.deepEqual((await entries(page)).filter(e=>e[0]==='accent'),[['accent','#123456']]);
      await page.$eval('#accent',el=>el.open());
      await page.waitForSelector('.eui-color-picker-popup .hex-input input',{visible:true});
      assert.equal(await page.$eval('.eui-color-picker-popup .hex-input input',el=>el.value),'#123456');
      await page.$eval('#accent',el=>el.close());
      await page.waitForFunction(()=>!document.querySelector('.eui-color-picker-popup'));
      await page.$eval('#profile',el=>el.reset());await settle(page);
      assert.deepEqual((await entries(page)).filter(e=>e[0]==='accent'),[['accent','#AABBCC']]);
      // Phase 7: exercise actual compiled text fields, including an unrelated
      // render while an IME draft is in progress. Synthetic composition events
      // test wiring; operating-system IME coverage remains a manual check.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');
        for(const tag of ['eui-input','eui-textarea']) {
          const el=document.createElement(tag);el.id=`hardening-${tag}`;
          el.valueMode='controlled';el.value='seed';el.setAttribute('required','');
          main.append(el);await el.componentOnReady();
          el.testChanges=[];el.addEventListener('valueChange',e=>el.testChanges.push(e.detail));
        }
      });await settle(page);
      for(const tag of ['eui-input','eui-textarea']) {
        const id=`#hardening-${tag}`;
        await page.$eval(id,el=>{
          const field=el.querySelector('input,textarea');
          el.testChanges.length=0;field.focus();
          field.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
          field.value='سلام';field.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText'}));
          el.loading=!el.loading;
        });await settle(page);
        assert.deepEqual(await page.$eval(id,el=>[el.value,el.querySelector('input,textarea').value,el.testChanges]),['seed','سلام',[]],`${tag}: composition survives a render`);
        await page.$eval(id,el=>{
          const field=el.querySelector('input,textarea');
          field.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
        });await settle(page);
        assert.deepEqual(await page.$eval(id,el=>[el.value,el.querySelector('input,textarea').value,el.testChanges]),['seed','seed',['سلام']],`${tag}: rejected controlled composition reconciles once`);
        await page.$eval(id,el=>{el.value='';});await settle(page);
        assert.equal(await page.$eval(id,el=>el.querySelector('input,textarea').required),true,`${tag}: bare native required is forwarded`);
        assert.equal((await page.$eval(id,el=>el.validate())).valid,false,`${tag}: native required is reflected by validate()`);
      }
      // EUI-7.02: native search event wiring with freshly compiled controls.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');
        for(const tag of ['eui-dropdown','eui-auto-complete','eui-chips']) {
          const el=document.createElement(tag);el.id=`search-${tag}`;el.testRequests=[];el.testChanges=[];
          if(tag==='eui-auto-complete')el.fetchSuggestions=async query=>{el.testRequests.push(query);return ['سلام'];};
          else el.data=['سلام','other'];
          main.append(el);await el.componentOnReady();el.addEventListener('valueChange',e=>el.testChanges.push(e.detail));
        }
      });await settle(page);
      for(const tag of ['eui-dropdown','eui-auto-complete','eui-chips']) {
        const id=`#search-${tag}`;
        await page.$eval(id,el=>{
          const field=el.querySelector('input');field.focus();
          field.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
          field.value='س';field.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText'}));
        });await settle(page);
        assert.deepEqual(await page.$eval(id,el=>{const field=el.querySelector('input');return [field.value,field.getAttribute('aria-expanded'),el.testRequests,el.testChanges];}),['س','false',[],[]],`${tag}: draft does not search or select`);
        await page.$eval(id,el=>{
          const field=el.querySelector('input');field.value='سلام';
          field.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText'}));
          field.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
          field.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:false,inputType:'insertCompositionText'}));
        });
        await page.waitForFunction(selector=>document.querySelector(selector+' input')?.getAttribute('aria-expanded')==='true',{},id);
        assert.deepEqual(await page.$eval(id,el=>el.testRequests),tag==='eui-auto-complete'?['سلام']:[],`${tag}: one final query`);
        assert.deepEqual(await page.$eval(id,el=>el.testChanges),[],`${tag}: query does not commit selection`);
        await page.keyboard.press('Escape');await settle(page);
      }
      // EUI-7.04: actual calendar membership across views and legacy Datepicker submission.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');
        const calendar=document.createElement('eui-calendar');calendar.id='hardening-calendar';
        Object.assign(calendar,{selectedDate:new Date(2024,1,29),calendarViewMode:'month',holidayEventType:'both',calendarEvents:[null,{title:'Overnight',startDate:new Date(2024,1,28,23),dueDate:new Date(2024,2,1)}]});
        main.append(calendar);await calendar.componentOnReady();
        const form=document.createElement('form');form.id='hardening-date-form';
        const date=document.createElement('eui-datepicker');date.id='hardening-date';date.name='legacyDate';date.date=new Date(2024,1,29);
        form.append(date);main.append(form);await date.componentOnReady();
      });await settle(page);
      for(const [view,count] of [['month',2],['week',2],['day',1]]) {
        await page.$eval('#hardening-calendar',(el,view)=>{el.calendarViewMode=view;},view);
        await page.waitForFunction((view,count)=>{
          const el=document.querySelector('#hardening-calendar eui-'+view+'-view');
          return el && el.querySelectorAll('.event-title').length===count;
        },{},view,count);
        assert.deepEqual(await page.$$eval('#hardening-calendar .event-title',els=>els.map(e=>e.textContent)),Array(count).fill('Overnight'));
      }
      // EUI-8.05: replace the collection and verify dense membership across views.
      await page.$eval('#hardening-calendar',el=>{
        el.calendarEvents=Array.from({length:100},(_,i)=>({title:`Dense ${i}`,startDate:new Date(2024,1,29,9),dueDate:new Date(2024,1,29,10)}));
      });
      for(const view of ['month','week','day']) {
        await page.$eval('#hardening-calendar',(el,view)=>{el.calendarViewMode=view;},view);
        await page.waitForFunction(view=>{
          const el=document.querySelector('#hardening-calendar eui-'+view+'-view');
          return el && el.querySelectorAll('.event-title').length===100;
        },{},view);
        assert.deepEqual(await page.$$eval('#hardening-calendar .event-title',els=>els.map(e=>e.textContent)),Array.from({length:100},(_,i)=>`Dense ${i}`));
      }
      await page.$eval('#hardening-calendar',el=>{el.calendarEvents=[];});
      await page.waitForFunction(()=>document.querySelectorAll('#hardening-calendar .event-title').length===0);
      assert.equal(await page.$eval('#hardening-date-form',form=>new FormData(form).get('legacyDate')),'2024-02-29');
      await page.$eval('#hardening-date',el=>{el.date=new Date(2025,0,1);});await settle(page);
      assert.equal(await page.$eval('#hardening-date-form',form=>new FormData(form).get('legacyDate')),'2025-01-01');
      await page.$eval('#hardening-date-form',form=>form.reset());await settle(page);
      assert.equal(await page.$eval('#hardening-date-form',form=>new FormData(form).get('legacyDate')),'2024-02-29');
      // EUI-7.05: actual pointer wiring and finite passive indicator state.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');
        // Isolate native pointer hit testing from the tall calendar and preceding forms.
        main.replaceChildren();
        window.scrollTo(0,0);
        for(const [tag,id,props] of [
          ['eui-slider','numeric-slider',{defaultValue:.25,styleValue:'width:240px;'}],
          ['eui-knob','numeric-knob',{min:-10,max:10,value:20,isPercent:true}],
          ['eui-progressbar','numeric-progress',{value:.29,styleValue:'width:240px;'}]
        ]) {
          const el=document.createElement(tag);el.id=id;Object.assign(el,props);main.append(el);await el.componentOnReady();
          el.testChanges=[];el.addEventListener('valueChange',e=>el.testChanges.push(e.detail));
        }
      });await settle(page);
      const numericTrack='#numeric-slider [role=slider]';
      // Check the visible track independently from the padded pointer target.
      const visuals=()=>page.$eval(numericTrack,el=>{
        const track=el.querySelector('.sld--track'),fill=track.querySelector('.sld--value');
        const r=track.getBoundingClientRect(),f=fill.getBoundingClientRect(),b=el.getBoundingClientRect();
        const t=getComputedStyle(track),v=getComputedStyle(fill);
        return {ratio:f.width/r.width,trackHeight:r.height,targetHeight:b.height,radius:t.borderTopLeftRadius,
          fillRadius:v.borderTopLeftRadius,background:t.backgroundColor,fill:v.backgroundColor,clip:t.overflow};
      });
      const initialVisual=await visuals();
      assert.ok(Math.abs(initialVisual.ratio-.25)<.005,`${dir}/${scheme}: initial Slider fill`);
      assert.ok(initialVisual.trackHeight>0&&initialVisual.targetHeight>=23.9,`${dir}/${scheme}: Slider target geometry`);
      assert.equal(initialVisual.radius,initialVisual.fillRadius,`${dir}/${scheme}: matching track and fill radius`);
      assert.equal(initialVisual.clip,'hidden');
      // Establish keyboard focus visibility without modifying the value.
      await page.keyboard.press('Tab');
      await page.$eval(numericTrack,el=>el.focus({preventScroll:true}));
      await page.waitForFunction(selector=>document.querySelector(selector).matches(':focus-visible'),{},numericTrack);
      await settle(page);
      const focusedVisual=await visuals();
      assert.equal(focusedVisual.fill,initialVisual.fill,`${dir}/${scheme}: focus preserves fill color`);
      await page.$eval(numericTrack,el=>el.blur());
      await page.$eval(numericTrack,el=>{
        el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        // This is a secondary-button rejection test, not a native context-menu test.
        el.addEventListener('contextmenu',event=>event.preventDefault());
        el.pointerTrace=[];
        for(const type of ['pointerdown','pointermove','pointerup','pointercancel','gotpointercapture','lostpointercapture']) {
          el.addEventListener(type,event=>el.pointerTrace.push({type,button:event.button,buttons:event.buttons,
            primary:event.isPrimary,x:event.clientX,pointerId:event.pointerId}),true);
        }
      });await settle(page);
      const pointerContext=`${dir}/${scheme}: Slider`;
      const point=async ratio=>page.$eval(numericTrack,(el,{ratio,dir})=>{
        const r=el.getBoundingClientRect(), actual=getComputedStyle(el).direction;
        const x=r.left+r.width*(dir==='rtl'?1-ratio:ratio),y=r.top+r.height/2;
        const hit=document.elementFromPoint(x,y);
        return {x,y,width:r.width,direction:actual,hit:!!hit&&el.contains(hit),target:hit?.outerHTML.slice(0,180)};
      },{ratio,dir});
      const hitPoint=async ratio=>{
        const p=await point(ratio);
        assert.equal(p.direction,dir,`${pointerContext}: computed direction`);
        assert.ok(p.width>0&&p.hit,`${pointerContext}: pointer target at ${ratio}: ${JSON.stringify(p)}`);
        return p;
      };
      const state=()=>page.$eval(numericTrack,el=>({value:Number(el.getAttribute('aria-valuenow')),
        changes:el.closest('eui-slider').testChanges,trace:el.pointerTrace}));
      const expectValue=async (ratio,stage)=>{
        const actual=await state();
        // Raw visual ARIA values may contain sub-pixel rounding; the canonical event is two decimals.
        assert.equal(Math.round(actual.value),ratio*100,`${pointerContext}: ${stage}: ${JSON.stringify(actual)}`);
        assert.equal(actual.changes.at(-1),ratio,`${pointerContext}: canonical ${stage}: ${JSON.stringify(actual)}`);
      };
      let p=await hitPoint(.75);
      await page.mouse.click(p.x,p.y,{button:'right'});await settle(page);
      const secondary=await state();
      assert.deepEqual(secondary.changes,[],`${pointerContext}: secondary pointer must not select`);
      assert.equal(secondary.value,25,`${pointerContext}: secondary pointer preserves initial value`);
      assert.ok(secondary.trace.some(e=>e.type==='pointerdown'&&e.button===2),`${pointerContext}: secondary pointer reached track`);
      // Start away from the initial .25 so a missing down handler cannot pass silently.
      p=await hitPoint(.4);await page.mouse.move(p.x,p.y);await settle(page);
      p=await hitPoint(.4);await page.mouse.move(p.x,p.y);await page.mouse.down();
      try {
        await settle(page);await expectValue(.4,'primary pointer down');
        // Remeasure after focus and rendering, not from stale pre-focus coordinates.
        p=await hitPoint(.75);await page.mouse.move(p.x,p.y,{steps:4});await settle(page);
        await expectValue(.75,'pointer drag follows inline direction');
      } finally {await page.mouse.up();}
      await settle(page);await expectValue(.75,'pointer release');
      p=await hitPoint(.5);await page.mouse.move(p.x,p.y);await settle(page);
      await expectValue(.75,'released pointer cannot change value');
      assert.deepEqual(await page.$eval('#numeric-knob',el=>[el.getAttribute('aria-valuenow'),el.querySelector('.value').textContent]),['10','10%']);
      await page.$eval('#numeric-knob',el=>{el.value=-10;});await settle(page);
      assert.equal(await page.$eval('#numeric-knob .progress',el=>el.style.strokeOpacity),'0','empty meter does not show a cap dot');
      assert.deepEqual(await page.$eval('#numeric-progress',el=>[el.getAttribute('aria-valuenow'),el.querySelector('.prg--value').style.width]),['29','29%']);
      await page.$eval('#numeric-progress',el=>{el.value=NaN;});await settle(page);
      assert.deepEqual(await page.$eval('#numeric-progress',el=>[el.getAttribute('aria-valuenow'),el.querySelector('.prg--value').style.width]),['0','0%']);
      // EUI-7.07: compiled presentation data updates and native action semantics.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');main.replaceChildren();
        const form=document.createElement('form');form.id='presentation-form';form.submits=0;form.actions=0;
        form.addEventListener('submit',event=>{event.preventDefault();form.submits++;});
        main.append(form);
        const fixtures=[
          ['eui-empty-state','presentation-empty',{primaryAction:'Create'}],
          ['eui-feed','presentation-feed',{mode:'career',data:[null,{Title:'Valid career',date:'bad',careerData:[null,{Title:'Valid row',start:'bad',end:'bad'}]}]}],
          ['eui-stat','presentation-stat',{data:{Zero:0,False:false,Text:'Ready'}}],
          ['eui-toggle','presentation-toggle',{name:'mode',data:[null,{text:'One'},null,{text:'Two'}],defaultValue:1}]
        ];
        for(const [tag,id,props] of fixtures) {
          const el=document.createElement(tag);el.id=id;Object.assign(el,props);form.append(el);await el.componentOnReady();
          if(tag==='eui-empty-state')el.addEventListener('primaryClick',()=>form.actions++);
        }
      });await settle(page);
      assert.equal(await page.$eval('#presentation-empty button',el=>el.type),'button');
      await page.$eval('#presentation-empty button',el=>el.click());await settle(page);
      assert.deepEqual(await page.$eval('#presentation-form',el=>[el.actions,el.submits]),[1,0],'Empty State action must not submit form');
      assert.deepEqual(await page.$$eval('#presentation-feed .fd--career .title',els=>els.map(el=>el.textContent)),['Valid career']);
      assert.equal(await page.$eval('#presentation-feed .time-start',el=>el.textContent),'');
      assert.deepEqual(await page.$$eval('#presentation-stat .stat--data',els=>els.map(el=>el.textContent)),['0','false','Ready']);
      await page.$eval('#presentation-stat',el=>{el.data={Updated:7};});await settle(page);
      assert.deepEqual(await page.$$eval('#presentation-stat .stat--data',els=>els.map(el=>el.textContent)),['7']);
      assert.equal(await page.$eval('#presentation-form',el=>new FormData(el).get('mode')),'1');
      await page.$eval('#presentation-toggle .item:last-child',el=>el.click());await settle(page);
      assert.equal(await page.$eval('#presentation-form',el=>new FormData(el).get('mode')),'3','Toggle retains source index after malformed rows');
      // EUI-8.02: compiled dynamic imports, SVG readiness, cached updates and fallback.
      await page.evaluate(async()=>{
        const main=document.querySelector('main');main.replaceChildren();
        const types=['micro','mini','outline','solid'];
        const icons=types.map(type=>{const el=document.createElement('eui-icon');el.id=`lazy-${type}`;el.type=type;el.name='academic-cap';main.append(el);return el;});
        await Promise.all(icons.map(el=>el.componentOnReady()));
      });
      await page.waitForFunction(()=>['micro','mini','outline','solid'].every(type=>document.querySelector(`#lazy-${type} svg`)));
      const original=await page.$$eval('main eui-icon svg',els=>els.map(el=>el.outerHTML));
      assert.equal(original.length,4);
      await page.evaluate(()=>document.querySelectorAll('main eui-icon').forEach(el=>{el.name='archive-box';}));
      await page.waitForFunction(previous=>[...document.querySelectorAll('main eui-icon svg')].length===4&&[...document.querySelectorAll('main eui-icon svg')].every((el,i)=>el.outerHTML!==previous[i]),{},original);
      await page.$eval('#lazy-micro',el=>{el.name='missing-eui-icon';});
      await page.waitForFunction(()=>document.querySelector('#lazy-micro').textContent.includes('Icon not found'));
      await page.$eval('#lazy-micro',el=>{el.name='check';});
      await page.waitForFunction(()=>!!document.querySelector('#lazy-micro svg'));
      // EUI-8.04: all large-popup rows remain reachable and accepted values keep their domain semantics.
      for(const tag of ['eui-dropdown','eui-auto-complete','eui-chips']) {
        await page.evaluate(async tag=>{
          const main=document.querySelector('main');main.replaceChildren();
          const el=document.createElement(tag);el.id='large-choice';el.testChanges=[];
          const values=Array.from({length:1000},(_,i)=>i);
          if(tag==='eui-auto-complete')el.fetchSuggestions=async()=>values;
          else el.data=values;
          if(tag==='eui-chips')el.defaultValue=[0,100,999];
          el.addEventListener('valueChange',event=>el.testChanges.push(event.detail));
          main.append(el);await el.componentOnReady();await el.setFocus();await el.open();
        },tag);
        await page.waitForFunction(()=>{
          const field=document.querySelector('#large-choice input'),popup=document.getElementById(field?.getAttribute('aria-controls'));
          return popup?.querySelectorAll('[role=option]').length===1000&&getComputedStyle(popup).visibility==='visible';
        });
        await page.keyboard.press('ArrowUp');
        assert.deepEqual(await page.$eval('#large-choice input',field=>{
          const popup=document.getElementById(field.getAttribute('aria-controls'));
          const rows=popup.querySelectorAll('[role=option]');
          return [rows.length,field.getAttribute('aria-activedescendant')===rows[999].id,rows[999].textContent,rows[999].getAttribute('aria-selected')];
        }),[1000,true,'999',tag==='eui-chips'?'true':'false'],`${tag}: last option reachable and correctly selected`);
        await page.keyboard.press('Enter');await settle(page);
        assert.deepEqual(await page.$eval('#large-choice',el=>el.testChanges),tag==='eui-chips'?[[0,100]]:[999],`${tag}: commit last option`);
        await page.$eval('#large-choice',el=>el.close());
      }
      assert.deepEqual(errors,[],'no uncaught component errors');
      console.log(`PASS compiled native forms, keyboard and feedback: ${dir} / ${scheme}`);
    } finally {await page.close();}
  }
  console.log('4 compiled-component smoke configurations passed. Not a full browser or AT conformance test.');
} finally {
  await browser?.close();
  if(server.listening) await new Promise(ok=>server.close(ok));
}
