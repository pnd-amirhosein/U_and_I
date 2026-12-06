// Actual compiled elements, not Stencil decorator mocks. Imported in a fresh
// browser page per registration mode. Keep registration independently testable.
export async function registerNative(mode, tags, registry, load, win) {
    if (!['lazy', 'individual'].includes(mode)) throw new Error(`Unknown registration mode: ${mode}`);
    if (!tags.length || new Set(tags).size !== tags.length || tags.some(tag => !/^eui-[a-z0-9-]+$/.test(tag))) throw new Error('Invalid component tag inventory');
    if (tags.some(tag => registry.get(tag))) throw new Error('Registration requires a fresh document');
    if (mode === 'lazy') {
        const loader = await load('/loader/index.js');
        if (typeof loader.defineCustomElements !== 'function') throw new Error('Missing loader registration export');
        await loader.defineCustomElements(win);
    } else {
        for (const tag of tags) {
            const path = `/dist/components/${tag}.js`;
            const module = await load(path);
            if (typeof module.defineCustomElement !== 'function') throw new Error(`${tag}: missing defineCustomElement`);
            await module.defineCustomElement();
            const constructor = registry.get(tag);
            if (!constructor) throw new Error(`${tag}: not registered`);
            await module.defineCustomElement();
            if (registry.get(tag) !== constructor) throw new Error(`${tag}: registration identity changed`);
        }
    }
    const missing = tags.filter(tag => !registry.get(tag));
    if (missing.length) throw new Error(`Missing registered tags: ${missing.join(', ')}`);
    return tags.length;
}
const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
async function until(predicate, label) {
    const deadline = performance.now() + 10000;
    while (!predicate()) {
        if (performance.now() >= deadline) throw new Error(`Timed out: ${label}`);
        await new Promise(resolve => requestAnimationFrame(resolve));
    }
}
function equal(actual, expected, label) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
const field = host => host.querySelector('input,textarea');
async function ready(host, selector) {
    // componentOnReady is specific to lazy output; individual elements do
    // not need to expose it. Assert concrete rendered DOM in both modes.
    if (typeof host.componentOnReady === 'function') await host.componentOnReady();
    if (selector) await until(() => !!host.querySelector(selector), `${host.localName} rendered ${selector}`);
    await settle();
}
function add(parent, tag, props = {}, attrs = {}, text) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    Object.assign(el, props);
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
}
const entries = form => [...new FormData(form).entries()].map(pair => JSON.stringify(pair)).sort();
const expectedEntries = [ ['username','Alex'],['notes','Notes'],['country','{"code":"DE","name":"Germany"}'],['suggestion','Alpha'],['tags','one'],['tags','two'],['date','2024-02-29'],['group','a'],['standalone','yes'],['level','0.25'],['mode','1'],['accent','#AABBCC'] ].map(pair => JSON.stringify(pair)).sort();
export async function runNativeContracts(mode, tags) {
    const checks = [];
    let stage = 'registration';
    const main = document.querySelector('main');
    try {
        const registered = await registerNative(mode, tags, customElements, path => import(path), window);
        checks.push({name:stage, registered});
        stage = 'primitive properties, slot and native attributes';
        const button = add(main, 'eui-button', {disabled:true, variant:'success'}, {id:'contract-button'}, 'Save profile');
        await ready(button, 'button');
        const nativeButton = button.querySelector('button');
        equal([nativeButton.disabled,nativeButton.textContent.trim()], [true,'Save profile'], stage);
        button.disabled = false;
        await until(() => !nativeButton.disabled, 'enabled native button');
        button.setAttribute('disabled','');
        await until(() => nativeButton.disabled, 'boolean attribute');
        button.removeAttribute('disabled');
        await until(() => !nativeButton.disabled, 'removed boolean attribute');
        checks.push({name:stage});
        stage = 'controlled text, event propagation and methods';
        const form = document.createElement('form'); form.id = 'controlled-contract'; main.append(form);
        const validation = {custom: value => value === 'accepted' || 'Accept the new value'};
        const input = add(form,'eui-input',{valueMode:'controlled',value:'seed',validation},{name:'text',required:''});
        await ready(input,'input');
        equal(input.validation === validation,true,'callback-bearing object property identity');
        equal((await input.validate()).valid,false,'validation callback');
        const events=[];
        let accept=false;
        form.addEventListener('valueChange', event=>{
            if(event.target!==input)return;
            events.push({detail:event.detail,bubbles:event.bubbles,composed:event.composed,cancelable:event.cancelable,accepted:new FormData(form).get('text')});
            if(accept)input.value=event.detail;
        });
        await input.setFocus(); equal(document.activeElement===field(input),true,'setFocus');
        const edit=value=>{field(input).value=value;field(input).dispatchEvent(new InputEvent('input',{bubbles:true,composed:true}));};
        edit('rejected');await settle();
        equal([input.value,field(input).value],['seed','seed'],'controlled rejection');
        accept=true;edit('accepted');await settle();
        equal([input.value,field(input).value,new FormData(form).get('text')],['accepted','accepted','accepted'],'controlled acceptance');
        equal((await input.validate()).valid,true,'accepted validation');
        equal(events,[{detail:'rejected',bubbles:true,composed:true,cancelable:false,accepted:'seed'},{detail:'accepted',bubbles:true,composed:true,cancelable:false,accepted:'seed'}],'domain events and accepted FormData during dispatch');
        input.value='external';await settle();equal(events.length,2,'external write is silent');
        await input.clearValue();await settle();equal([input.value,field(input).value,events.length,events[2]?.detail],['','',3,''],'clearValue');
        equal((await input.validate()).valid,false,'empty required value');
        form.remove();button.remove();await settle();checks.push({name:stage});
        stage = 'native form serialization and complex properties';
        const profile=document.createElement('form');profile.id='native-profile';const fields=document.createElement('fieldset');profile.append(fields);main.append(profile);
        const country={code:'DE',name:'Germany'}, data=[country,{code:'FR',name:'France'}], date=new Date(2024,1,29);
        const fetchSuggestions=async()=>['Alpha','Beta'];
        const text=add(fields,'eui-input',{defaultValue:'Alex'},{name:'username'});
        const notes=add(fields,'eui-textarea',{defaultValue:'Notes'},{name:'notes'});
        const dropdown=add(fields,'eui-dropdown',{data,displayField:'name',defaultSelection:country},{name:'country'});
        const autocomplete=add(fields,'eui-auto-complete',{defaultValue:'Alpha',fetchSuggestions},{name:'suggestion'});
        const chips=add(fields,'eui-chips',{defaultValue:['one','two'],data:['one','two']},{name:'tags'});
        const picker=add(fields,'eui-datepicker',{defaultSelection:date},{name:'date'});
        const consent=add(fields,'eui-checkbox',{defaultValue:'partial',required:true},{name:'consent'});
        const group=add(fields,'eui-radio-group',{defaultValue:'a'},{name:'group'});
        add(group,'eui-radio',{value:'a'},{name:'ignored'},'First');add(group,'eui-radio',{value:'b'},{name:'ignored'},'Second');
        add(fields,'eui-radio',{value:'yes',checked:true},{name:'standalone'},'Standalone');
        add(fields,'eui-slider',{defaultValue:.25},{name:'level'});
        add(fields,'eui-toggle',{data:[{text:'One'},{text:'Two'}],defaultValue:1},{name:'mode'});
        const color=add(main,'eui-color-picker',{defaultValue:'#AABBCC',form:'native-profile'},{name:'accent'});
        for(const host of [text,notes,dropdown,autocomplete,chips,picker,consent,group,color])await ready(host, [text,notes,dropdown,autocomplete,chips,picker].includes(host)?'input,textarea':undefined);
        await until(()=>JSON.stringify(entries(profile))===JSON.stringify(expectedEntries),'exact native form entries');
        equal([dropdown.data===data,autocomplete.fetchSuggestions===fetchSuggestions,picker.defaultSelection instanceof Date,picker.defaultSelection.getTime()===date.getTime()],[true,true,true,true],'object, function and Date properties');
        equal(profile.checkValidity(),false,'partial required checkbox is invalid');
        checks.push({name:stage,entries:expectedEntries.length});
        stage='popup methods, selection payload, reset and fieldset';
        const selectionEvents=[];dropdown.addEventListener('valueChange',event=>selectionEvents.push(event.detail));
        await dropdown.setFocus();await dropdown.open();
        const popup=()=>document.querySelector('.eui-dropdown-suggestions');
        await until(()=>popup()?.querySelectorAll('[role=option]').length===2&&getComputedStyle(popup()).visibility==='visible','dropdown visible');
        const original=popup();await dropdown.open();equal(popup()===original,true,'repeated open');
        await dropdown.close();await settle();equal(!!popup(),false,'explicit close');
        await dropdown.open();await until(()=>popup()?.querySelectorAll('[role=option]').length===2&&getComputedStyle(popup()).visibility==='visible','dropdown reopened');
        popup().querySelectorAll('[role=option]')[1].click();await settle();
        equal([selectionEvents.length,selectionEvents[0]===data[1],new FormData(profile).get('country')],[1,true,JSON.stringify(data[1])],'selection domain object and native serialization');
        equal(!!popup(),false,'commit closes popup');
        profile.reset();await settle();equal(entries(profile),expectedEntries,'reset restores initial accepted values');equal(selectionEvents.length,1,'reset is silent');
        fields.disabled=true;await settle();equal(entries(profile),[JSON.stringify(['accent','#AABBCC'])],'disabled fieldset omits owned values, not external field');
        fields.disabled=false;await settle();equal(entries(profile),expectedEntries,'fieldset reenabling');
        profile.remove();color.remove();await settle();equal(!!popup(),false,'no connected dropdown portal after removal');
        checks.push({name:stage});
        return {mode,passed:true,checks};
    } catch (error) {
        return {mode,passed:false,checks,stage,error:String(error.message??error),stack:error.stack,forms:[...main.querySelectorAll('form')].map(form=>({id:form.id,entries:[...new FormData(form).entries()]})),body:document.body.innerHTML.slice(0,2000)};
    }
}
