// Playground-only editing policy. Never expose arbitrary nativeAttrs, CSS,
// callbacks, URLs, ownership switches or internal/legacy state as text inputs.
export const editPolicy = {
  'eui-auto-complete': ['placeholder','disabled','readonly','loading','required'],
  'eui-badge': ['type','color'],
  'eui-breadcrumb': ['data'],
  'eui-button': ['variant','mode','size','disabled','loading'],
  'eui-calendar': ['selectedDate','calendarEvents','calendarViewMode','interactive','holidayEventType'],
  'eui-card': ['mode','orientation'],
  'eui-checkbox': ['defaultValue','size','mode','disabled','readonly','required'],
  'eui-chips': ['data','placeholder','disabled','readonly','loading','required'],
  'eui-color-picker': ['defaultValue','mode','disabled','readonly','required'],
  'eui-datepicker': ['defaultSelection','placeholder','disabled','readonly','loading','required','noClearButton'],
  'eui-dialogue': ['headerMessage','variant'],
  'eui-dropdown': ['data','placeholder','disabled','readonly','loading','required','compact','noClearButton'],
  'eui-empty-state': ['primaryAction','secondaryAction'],
  'eui-feed': ['data'],
  'eui-icon': ['name','type'],
  'eui-input': ['value','placeholder','mode','compact','showClear','disabled','readonly','loading','invalid','errorMessage'],
  'eui-knob': ['value','min','max','isPercent'],
  'eui-paginator': ['totalPages','defaultValue','disabled','readonly'],
  'eui-progressbar': ['value','size'],
  'eui-radio': ['value','checked','disabled','readonly'],
  'eui-radio-group': ['defaultValue','alignment','disabled','readonly','required'],
  'eui-side-nav': ['size','mode','direction'],
  'eui-slider': ['defaultValue','size','disabled','readonly','required'],
  'eui-snackbar': ['open','dismiss','variant','header','message'],
  'eui-stat': ['data','orientation'],
  'eui-stepper': ['steps','defaultValue','orientation','disabled','readonly'],
  'eui-tab': ['data','defaultValue','disabled','readonly','collapse'],
  'eui-textarea': ['defaultValue','placeholder','mode','showClear','disabled','readonly','loading','invalid','errorMessage'],
  'eui-toggle': ['data','defaultValue','disabled','readonly','required'],
  'eui-tree': ['collapse'],
};
const literalStrings = raw => {
  const parts = raw.split('|').map(x=>x.trim());
  return parts.every(x=>/^(['"])[\w-]+\1$/.test(x)) ? parts.map(x=>x.slice(1,-1)) : null;
};
export function controlKind(tag,prop) {
  const {name,type:{raw,normalized}}=prop;
  if(tag==='eui-calendar' && name==='calendarViewMode') return {kind:'select',choices:['year','month','week','day']};
  if(tag==='eui-radio-group' && name==='defaultValue') return {kind:'select',choices:['email','sms']};
  if(raw==='Date'||raw==='Date | null') return {kind:'date'};
  if(name==='data'||name==='calendarEvents'||name==='steps') return {kind:'json'};
  if(tag==='eui-color-picker'&&name==='defaultValue') return {kind:'color'};
  const choices=literalStrings(raw);
  if(choices) return {kind:'select',choices};
  if(['boolean','string','number'].includes(normalized)) return {kind:normalized};
  throw Error(`Unsupported playground control ${tag}.${name}: ${raw}`);
}
export function controlDescriptors(tag,component) {
  if(!editPolicy[tag]) throw Error(`Missing playground policy: ${tag}`);
  return editPolicy[tag].map(name=>{
    const prop=component.props.find(p=>p.name===name);
    if(!prop) throw Error(`Unknown playground property ${tag}.${name}`);
    return {name,...controlKind(tag,prop),description:prop.documentation?.description??'',defaultExpression:prop.defaultValue};
  });
}
// Do not evaluate default expressions; only parse known scalar literals.
export function scalarDefault(control) {
  const x=control.defaultExpression;
  if(x===undefined) return undefined;
  if(x==='true'||x==='false') return x==='true';
  if(/^-?\d+(?:\.\d+)?$/.test(x)) return Number(x);
  if(/^(['"])[^\\]*\1$/.test(x)) return x.slice(1,-1);
  return undefined;
}
export function dateText(d) {
  return `${String(d.getFullYear()).padStart(4,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function localDate(s,withTime=false) {
  const match=typeof s==='string'&&s.match(withTime?/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/ : /^(\d{4})-(\d{2})-(\d{2})$/);
  if(!match) throw Error('Use a local date'+(withTime?' and time':'')+'.');
  const [,y,m,d,h='0',min='0']=match;
  const result=new Date(+y,+m-1,+d,+h,+min);
  if(result.getFullYear()!==+y||result.getMonth()!==+m-1||result.getDate()!==+d||result.getHours()!==+h||result.getMinutes()!==+min||+y<1900||+y>2100) throw Error('Invalid date (1900–2100).');
  return result;
}
const timeText=d=>`${dateText(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
export function toEditable(value) {
  if(value instanceof Date) return timeText(value);
  if(Array.isArray(value)) return value.map(toEditable);
  if(value&&typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,toEditable(v)]));
  return value;
}
// Preserve the authored data shape and reconstruct dates. No user expressions,
// functions, dynamic object keys, prototype mutation, HTML or script evaluation.
export function fromShape(value, sample, depth=0) {
  if(depth>8) throw Error('Data nesting is too deep.');
  if(sample instanceof Date) return localDate(value,true);
  if(Array.isArray(sample)) {
    if(!Array.isArray(value)||value.length>20||!sample.length) throw Error('Use an array of at most 20 example-shaped items.');
    return value.map(v=>fromShape(v,sample[0],depth+1));
  }
  if(sample&&typeof sample==='object') {
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==Object.keys(sample).length||Object.keys(sample).some(k=>!Object.hasOwn(value,k))) throw Error('Keep the example object keys.');
    return Object.fromEntries(Object.keys(sample).map(k=>[k,fromShape(value[k],sample[k],depth+1)]));
  }
  if(typeof value!==typeof sample||!['string','number','boolean'].includes(typeof value)||typeof value==='string'&&value.length>500||typeof value==='number'&&!Number.isFinite(value)) throw Error('Keep the example value types.');
  return value;
}
export function parseEdit(tag,control,raw,sample,props={}) {
  const {kind,name,choices}=control;
  if(kind==='boolean') {if(typeof raw!=='boolean') throw Error('Expected boolean.');return raw;}
  if(kind==='select') {if(!choices.includes(raw)) throw Error('Unknown option.');return raw;}
  if(kind==='date') return raw===''&&name==='defaultSelection'?null:localDate(raw);
  if(kind==='json') {
    if(typeof raw!=='string'||raw.length>12000) throw Error('Data is too large.');
    const value=fromShape(JSON.parse(raw),sample);
    if(name==='steps'&&value.length<1) throw Error('Provide at least one step.');
    if(tag==='eui-calendar'&&value.some(e=>e.dueDate<e.startDate)) throw Error('End must not precede start.');
    return value;
  }
  if(kind==='number') {
    if(typeof raw!=='string'||!raw.trim()||!Number.isFinite(Number(raw))) throw Error('Enter a finite number.');
    const n=Number(raw);
    if(Math.abs(n)>10000) throw Error('Magnitude must be at most 10000.');
    if(tag==='eui-slider'||tag==='eui-progressbar') {if(n<0||n>1) throw Error('Use a ratio from 0 to 1.');}
    if(tag==='eui-paginator'&&(!Number.isInteger(n)||n<1||n>100||name==='defaultValue'&&n>(props.totalPages??100)||name==='totalPages'&&n<(props.defaultValue??1))) throw Error('Use valid one-based pages (1–100).');
    if(['eui-stepper','eui-tab','eui-toggle'].includes(tag)&&(!Number.isInteger(n)||n<0||n>=((props.steps??props.data)?.length??0))) throw Error('Use a valid zero-based index.');
    if(tag==='eui-knob'&&(name==='min'&&n>=props.max||name==='max'&&n<=props.min)) throw Error('Minimum must be below maximum.');
    if(tag==='eui-knob'&&name==='value'&&(n<props.min||n>props.max)) throw Error('Value must be within the range.');
    return n;
  }
  if(typeof raw!=='string'||raw.length>500) throw Error('Use text up to 500 characters.');
  if(kind==='color'&&!/^#[0-9a-f]{6}$/i.test(raw)) throw Error('Use a six-digit hex color.');
  if(tag==='eui-icon'&&name==='name'&&!/^[a-z0-9-]{1,60}$/.test(raw)) throw Error('Use an icon name.');
  return raw;
}
// Serialize values as TypeScript source without interpolating executable input.
export function expressionFor(value) {
  if(value instanceof Date) return `new Date(${value.getFullYear()}, ${value.getMonth()}, ${value.getDate()}, ${value.getHours()}, ${value.getMinutes()})`;
  if(Array.isArray(value)) return `[${value.map(expressionFor).join(', ')}]`;
  if(value&&typeof value==='object') return `{ ${Object.entries(value).map(([k,v])=>`${expressionFor(k)}: ${expressionFor(v)}`).join(', ')} }`;
  return JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
}
export function editExpression(tag,name,value) {
  const expression=expressionFor(value);
  return tag==='eui-calendar'&&name==='calendarViewMode'?`${expression} as Components.EuiCalendar["calendarViewMode"]`:expression;
}
export function textNodes(node,path=[],inheritedSlot='default') {
  const slot=node.attrs?.slot??inheritedSlot;
  return [...(typeof node.text==='string'?[{path,text:node.text,slot}]:[]),...(node.children??[]).flatMap((child,i)=>textNodes(child,[...path,i],slot))];
}
export const atPath=(node,path)=>path.reduce((n,i)=>n.children[i],node);

export function cloneValue(value) {
  if(value instanceof Date) return new Date(+value);
  if(Array.isArray(value)) return value.map(cloneValue);
  if(value&&typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,cloneValue(v)]));
  return value;
}
export function validateSlotText(value) {
  if(typeof value!=='string'||value.length>500||/[{}`]/.test(value)) throw Error('Use plain text without template-expression delimiters ({ } `).');
  return value;
}
export const validTokenValue=value=>typeof value==='string'&&value.length<=40&&/^(?:#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|-?\d+(?:\.\d+)?(?:px|rem|em|%)?)$/i.test(value);
