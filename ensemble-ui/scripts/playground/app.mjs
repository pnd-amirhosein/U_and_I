import { defineCustomElements } from '/loader/index.mjs';
import { createThemeController } from '/dist/theme/themeRuntime.js';
import { recipes, controls, factories } from './recipes.mjs';
import { renderRecipe } from './example-renderer.mjs';
import { scalarDefault, dateText, toEditable, parseEdit, editExpression, textNodes, atPath, cloneValue, validateSlotText, validTokenValue } from './policy.mjs';
const $=id=>document.getElementById(id);
const preview=$('preview');
const manifest=await fetch('/metadata.json').then(r=>{if(!r.ok) throw Error('Metadata unavailable');return r.json();});
const tags=Object.keys(recipes).sort();
const allEvents=[...new Set(['click',...Object.values(manifest.components).flatMap(c=>c.events.map(e=>e.event))])];
const scheme=createThemeController(document.documentElement), theme=createThemeController(preview);
let selected,recipe,values,seedValues,host,generation=0,overrides={},log=[],listeners,activeControls=new Map();
const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const status=text=>{$('status').textContent=text;};
const error=text=>{$('error').textContent=text;};
function option(value,text=value){const el=make('option',text);el.value=value;return el;}
function filter() {
  const query=$('search').value.toLowerCase().trim();
  const visible=tags.filter(tag=>{const c=manifest.components[tag].discovery;return [tag,c.title,c.category,...c.keywords].join(' ').toLowerCase().includes(query);});
  $('component').replaceChildren(...visible.map(tag=>option(tag,manifest.components[tag].discovery.title)));
  $('count').textContent=`${visible.length} of ${tags.length} primary components`;
  if(visible.includes(selected)) $('component').value=selected;
  else $('component').selectedIndex=-1;
}
function syncSource(){if(recipe)$('source').textContent=renderRecipe(recipe,$('framework').value);}
function describe(detail,depth=0,seen=new WeakSet()) {
  if(detail instanceof Date) return Number.isNaN(+detail)?'Invalid Date':detail.toISOString();
  if(detail instanceof Event) return {type:detail.type,...(typeof detail.key==='string'?{key:detail.key}:{})};
  if(detail===null||detail===undefined||typeof detail==='boolean'||typeof detail==='number') return detail;
  if(typeof detail==='string')return detail.slice(0,500);
  if(typeof detail!=='object')return `[${typeof detail}]`;
  if(depth>=4||seen.has(detail))return '[…]';
  seen.add(detail);
  if(Array.isArray(detail))return detail.slice(0,12).map(v=>describe(v,depth+1,seen));
  return Object.fromEntries(Object.keys(detail).slice(0,12).map(k=>[k,describe(detail[k],depth+1,seen)]));
}
function renderLog(){$('events').replaceChildren(...log.map(x=>make('li',x)));}
function record(event) {
  let detail;
  try {detail=event instanceof CustomEvent?JSON.stringify(describe(event.detail)):'';}catch{detail='[unavailable]';}
  log.unshift(`${event.type} · ${event.target?.localName??selected}${detail!==undefined&&detail!==''?' · '+detail:''}`);log=log.slice(0,50);renderLog();
}
function setControlValue(name,value) {
  const control=activeControls.get(name);if(!control)return;
  if(control.type==='checkbox')control.checked=Boolean(value);else control.value=value??'';
}
function accept(event){
  const rule=recipe.event;
  if(event.target!==host||rule?.name!==event.type||rule.action==='log')return;
  const v=rule.action==='close'?false:event.detail;
  values.props[rule.prop]=v;recipe.node.props[rule.prop]=editExpression(selected,rule.prop,v);host[rule.prop]=v;
  setControlValue(rule.prop,v);syncSource();
}
function construct(node,data){
  const el=make(node.tag);
  for(const [name,value] of Object.entries(data.props))el[name]=cloneValue(value);
  for(const [name,value] of Object.entries(node.attrs??{}))el.setAttribute(name,value);
  if(node.text!==undefined)el.textContent=node.text;
  for(const [i,child] of (node.children??[]).entries())el.append(construct(child,data.children[i]));
  return el;
}
async function mount(){
  const ticket=++generation;error('');status('Rendering…');
  listeners?.abort();listeners=new AbortController();
  try {
    const next=construct(recipe.node,values);host=next;
    for(const name of allEvents)next.addEventListener(name,event=>{if(host!==next)return;record(event);accept(event);},{signal:listeners.signal});
    preview.replaceChildren(next);
    let timer;
    try {await Promise.race([Promise.all([next,...next.querySelectorAll('*')].filter(e=>e.localName.startsWith('eui-')).map(e=>e.componentOnReady())),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Component hydration timed out. Run npm run build.')),15000);})]);}finally{clearTimeout(timer);}
    if(ticket===generation)status('Ready · '+selected);
  }catch(e){if(ticket===generation){status('Preview unavailable');error(e.message);}}
}
function applyProperty(descriptor,field){
  try {
    const raw=descriptor.kind==='boolean'?field.checked:field.value;
    const v=parseEdit(selected,descriptor,raw,seedValues.props[descriptor.name],values.props);
    if(Array.isArray(v)&&['data','steps'].includes(descriptor.name)&&['eui-tab','eui-toggle','eui-stepper'].includes(selected)&&v.length<=(values.props.defaultValue??0))throw Error('Keep at least one item for the seeded index.');
    values.props[descriptor.name]=v;recipe.node.props??={};recipe.node.props[descriptor.name]=editExpression(selected,descriptor.name,v);syncSource();mount();
  }catch(e){error(`${descriptor.name}: ${e.message}`);}
}
function createField(d,index){
  const box=make('div');box.className='pg-field';
  const label=make('label',d.name);const id=`prop-${index}`;label.htmlFor=id;
  const value=Object.hasOwn(values.props,d.name)?values.props[d.name]:scalarDefault(d);
  let field;
  if(d.kind==='select'){field=make('select');field.append(...d.choices.map(x=>option(x)));if(value===undefined)field.selectedIndex=-1;else field.value=value;}
  else if(d.kind==='json'){field=make('textarea');field.value=JSON.stringify(toEditable(value),null,2);}
  else {field=make('input');field.type=({boolean:'checkbox',date:'date',number:'number',color:'color'})[d.kind]??'text';if(d.kind==='boolean')field.checked=Boolean(value);else if(d.kind==='date')field.value=value instanceof Date?dateText(value):'';else field.value=value??'';if(d.kind==='number')field.step='any';}
  field.id=id;field.dataset.prop=d.name;activeControls.set(d.name,field);
  const desc=make('small',d.description);desc.id=`desc-${index}`;field.setAttribute('aria-describedby',desc.id);
  box.append(label,field,desc);
  if(d.kind==='json'){const apply=make('button','Apply data');apply.type='button';apply.addEventListener('click',()=>applyProperty(d,field));box.append(apply);}
  else field.addEventListener('change',()=>applyProperty(d,field));
  return box;
}
function renderInspector(){
  activeControls=new Map();$('properties').replaceChildren(...controls[selected].map(createField));
  const comp=manifest.components[selected];
  $('readonly-props').replaceChildren(...comp.props.filter(p=>!activeControls.has(p.name)).map(p=>{const row=make('p');row.className='pg-muted';row.textContent=`${p.name}: ${p.type.raw} · ${p.documentation?.description??''}`;return row;}));
  const targets=textNodes(recipe.node);
  $('slots').replaceChildren(...targets.map((target,i)=>{
    const row=make('div'), label=make('label',`${target.slot} · text ${i+1}`),field=make('input');field.id=`slot-${i}`;label.htmlFor=field.id;field.value=target.text;field.maxLength=500;
    field.addEventListener('change',()=>{try{atPath(recipe.node,target.path).text=validateSlotText(field.value);syncSource();mount();}catch(e){error(e.message);}});row.append(label,field);return row;
  }));
  if(!targets.length)$('slots').append(make('p','No editable text in this example.'));
  const tokens=comp.tokens.filter(t=>manifest.tokenCatalog[t.name]&&['component','semantic'].includes(manifest.tokenCatalog[t.name].layer));
  $('token').replaceChildren(...tokens.map(t=>option(t.name)));
  $('apply-token').disabled=!tokens.length;$('token-value').disabled=!tokens.length;
  $('token-value').value=overrides[$('token').value]??'';
  $('methods').replaceChildren(...comp.methods.map(method=>{
    const row=make('div'),button=make('button',method.signature);button.type='button';button.disabled=method.parameters.length!==0;
    button.addEventListener('click',async()=>{const current=host;try{await current.componentOnReady();if(current!==host)return;const result=await current[method.name]();if(current===host)status(`${method.name}() resolved${result===undefined?'':': '+JSON.stringify(describe(result))}`);}catch(e){if(current===host)error(e.message);}});
    row.append(button,make('p',method.description));return row;
  }));
  if(!comp.methods.length)$('methods').append(make('p','No declared public methods.'));
}
function resetTokens(){overrides={};theme.reset();$('token-value').value='';$('token-source').textContent='';}
function choose(tag){
  if(!Object.hasOwn(recipes,tag))return;
  selected=tag;recipe=structuredClone(recipes[tag]);seedValues=factories[tag]();values=cloneValue(seedValues);
  if(tag==='eui-card'){values.props.img='/playground/card.svg';recipe.node.props.img=JSON.stringify(values.props.img);}
  const c=manifest.components[tag].discovery;$('tag').textContent=tag+' / '+c.category;$('title').textContent=c.title;$('description').textContent=c.description;$('notes').textContent=recipe.notes;
  log=[];renderLog();resetTokens();renderInspector();syncSource();mount();
}
$('component').addEventListener('change',()=>choose($('component').value));
$('search').addEventListener('input',filter);
$('reset').addEventListener('click',()=>choose(selected));
$('framework').addEventListener('change',syncSource);
$('clear-events').addEventListener('click',()=>{log=[];renderLog();});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('source').textContent);status('Source copied');}catch{error('Clipboard unavailable; select the source manually.');}});
$('scheme').addEventListener('change',()=>scheme.setScheme($('scheme').value));
$('direction').addEventListener('change',()=>{preview.dir=$('direction').value;theme.refresh();});
$('token').addEventListener('change',()=>{$('token-value').value=overrides[$('token').value]??'';});
$('apply-token').addEventListener('click',()=>{
  const name=$('token').value,value=$('token-value').value.trim();
  if(!name||!validTokenValue(value)){error('Use a hex color, number or CSS length.');return;}
  try{const next={...overrides,[name]:value};theme.apply(next);overrides=next;$('token-source').textContent=`.example-scope {\n${Object.entries(overrides).map(([k,v])=>`  ${k}: ${v};`).join('\n')}\n}`;error('');}catch(e){error(e.message);}
});
$('reset-tokens').addEventListener('click',resetTokens);
window.addEventListener('pagehide',event=>{if(!event.persisted){listeners?.abort();theme.dispose();scheme.dispose();}});
try {
  await defineCustomElements(window);
  await Promise.all(Object.keys(manifest.components).map(tag=>customElements.whenDefined(tag)));
  filter();$('component').value='eui-button';choose('eui-button');
}catch(e){status('Initialization failed');error(e.message);}
