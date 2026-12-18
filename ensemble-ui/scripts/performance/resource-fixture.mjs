// Compiled browser diagnostic. No component internals, inline host styles,
// listener monkeypatches, or references to completed fixture elements.
export const resourceScenarios = [
    {name:'dropdown',tag:'eui-dropdown',popup:'.eui-dropdown-suggestions'},
    {name:'autocomplete',tag:'eui-auto-complete',popup:'.eui-autocomplete-suggestions'},
    {name:'chips-suggestions',tag:'eui-chips',popup:'.eui-chips-suggestions'},
    {name:'chips-menu',tag:'eui-chips',popup:'.eui-chips-selected-menu'},
    {name:'datepicker',tag:'eui-datepicker',popup:'.eui-datepicker-menu'},
    {name:'color-picker',tag:'eui-color-picker',popup:'.eui-color-picker-popup'},
];
const portals=resourceScenarios.map(s=>s.popup).join(',');
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function settle(){await frame();await frame();}
async function until(predicate,label){
    const deadline=performance.now()+10000;
    while(!predicate()) {if(performance.now()>deadline)throw new Error(`Resource fixture: ${label}`);await frame();}
}
function detachedPopups(){return [...document.body.children].filter(el=>el.matches(portals));}
async function ready(host){
    await customElements.whenDefined(host.localName);if(typeof host.componentOnReady==='function')await host.componentOnReady();
    await until(()=>host.childElementCount>0,`${host.localName} rendered`);
    for(let i=0;i<10;i++){
        const pending=[...host.querySelectorAll('*')].filter(el=>el.localName.startsWith('eui-')&&typeof el.componentOnReady==='function'&&!el.classList.contains('hydrated'));
        if(!pending.length)return;
        await Promise.all(pending.map(async el=>{await customElements.whenDefined(el.localName);await el.componentOnReady();}));
    }
}
async function assertClean(root,label){
    await settle();
    if(detachedPopups().length||root.childElementCount)throw new Error(`${label}: retained connected fixture or detached popup`);
}
export async function resourceCycle(scenario){
    const root=document.querySelector('main');
    await assertClean(root,'before cycle');
    const host=document.createElement(scenario.tag);
    if(scenario.name==='dropdown'||scenario.name.startsWith('chips'))host.data=['Alpha','Beta','Gamma'];
    if(scenario.name==='autocomplete')host.fetchSuggestions=async()=>['Alpha','Beta','Gamma'];
    if(scenario.name==='chips-menu')host.defaultValue=['Alpha','Beta'];
    if(scenario.name==='datepicker')host.defaultSelection=new Date(2024,1,29);
    if(scenario.name==='color-picker')host.defaultValue='#AABBCC';
    let opened=0,explicitCloses=0,disconnectsWhileOpen=0;
    let stage='initial mount';
    const open=async()=>{
        if(scenario.name==='chips-menu'){
            await until(()=>!!host.querySelector('.counter'),'Chips counter');host.querySelector('.counter').click();
        }else await host.open();
        await until(()=>{const popup=detachedPopups().find(el=>el.matches(scenario.popup));return !!popup&&getComputedStyle(popup).visibility==='visible'&&getComputedStyle(popup).display!=='none';},`${scenario.name} visible (${scenario.popup})`);
        const popup=detachedPopups().find(el=>el.matches(scenario.popup));
        if(detachedPopups().length!==1)throw new Error(`${scenario.name}: unexpected popup count`);
        await readyChildren(popup);await settle();opened++;
    };
    try {
        root.append(host);await ready(host);stage='first open';await open();
        stage='explicit close';await host.close();await settle();explicitCloses++;
        if(detachedPopups().length)throw new Error(`${scenario.name}: explicit close left a popup`);
        if(scenario.name==='datepicker'&&!host.querySelector(scenario.popup))throw new Error('Datepicker menu was not restored');
        stage='reopen';await open();stage='first disconnect';host.remove();disconnectsWhileOpen++;await assertClean(root,'first disconnect');
        stage='reconnect';root.append(host);await ready(host);stage='open after reconnect';await open();stage='reconnected disconnect';host.remove();disconnectsWhileOpen++;await assertClean(root,'reconnected disconnect');
        return {opened,explicitCloses,disconnectsWhileOpen,connectedPortals:detachedPopups().length,fixtureElements:root.querySelectorAll('*').length};
    }catch(error){
        const bodyChildren=[...document.body.children].map(el=>({tag:el.localName,classes:el.getAttribute('class'),visibility:getComputedStyle(el).visibility,display:getComputedStyle(el).display}));
        throw new Error(`${scenario.name} / ${stage}: ${error.message}; ${JSON.stringify({expectedPopup:scenario.popup,hostConnected:host.isConnected,hostChildren:host.childElementCount,bodyChildren})}`,{cause:error});
    }finally{host.remove();await settle();}
}
async function readyChildren(parent){
    for(let i=0;i<10;i++){
        const pending=[...parent.querySelectorAll('*')].filter(el=>el.localName.startsWith('eui-')&&typeof el.componentOnReady==='function'&&!el.classList.contains('hydrated'));
        if(!pending.length)return;
        await Promise.all(pending.map(async el=>{await customElements.whenDefined(el.localName);await el.componentOnReady();}));
    }
}
