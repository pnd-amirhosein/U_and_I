import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { component, nodes, withClass, evaluateSource, root } from '../helpers/component-source.mjs';

const view = (c, name) => nodes(c.render(), withClass(name));
const text = node => (node?.children ?? []).map(child => typeof child === 'object' ? text(child) : String(child ?? '')).join('');
const prop = (c, name) => view(c, name)[0].props;
const helper = path => evaluateSource(join(root, path), id => { throw new Error(id); });
const presentation = helper('packages/core/utils/helpers/presentation.ts');

test('Badge retains every declared type/color and falls back to its defaults for invalid variants', () => {
    const c = component('badge', 'EUIBadge');
    for (const type of ['blank','icon','number','text-icon','text']) {
        c.type=type; assert.equal(prop(c,'bdg').class[`bdg--${type}`],true);
    }
    for (const color of ['primary','success','warning','danger','outline','outline-filled','pending']) {
        c.color=color; assert.equal(prop(c,'bdg').class[`bdg--${color}`],true);
    }
    c.type=null; c.color='__proto__';
    assert.deepEqual(prop(c,'bdg').class,{bdg:true,'bdg--blank':true,'bdg--primary':true});
    assert.equal(c.color,'__proto__');
});

test('Button normalizes runtime visual variants while preserving explicit submit/reset and disabled semantics', () => {
    const c=component('button','EUIButton'); c.size=0;c.variant='unknown';c.mode=null;c.nativeAttrs={type:'submit','aria-label':'Save'};
    let b=prop(c,'btn');assert.deepEqual(b.class,{btn:true,'btn--md':true,'btn--primary':true,'btn--normal':true});assert.equal(b.type,'submit');assert.equal(b['aria-label'],'Save');
    c.size='lg';c.variant='warning';c.mode='outline';c.loading=true;c.nativeAttrs={type:'reset'};
    b=prop(c,'btn');assert.deepEqual(b.class,{btn:true,'btn--lg':true,'btn--warning':true,'btn--outline':true});assert.equal(b.disabled,true);assert.equal(b.type,'reset');
});

test('Card keeps consumer slots and existing valid variants while rejecting invalid image and variant values', () => {
    const c=component('card','EUICard');c.img=null;c.orientation='diagonal';c.mode='bad';c.styleValue={};
    c.componentWillLoad();assert.equal(prop(c,'image').style.backgroundImage,'none');assert.equal(prop(c,'crd').class['crd--vertical'],true);assert.equal(prop(c,'crd').class['crd--classic'],true);
    assert.equal(nodes(c.render(),n=>n.tag==='slot').length,1);
    c.img='/avatar (1).png';c.orientation='horizontal';c.mode='belt';
    assert.equal(prop(c,'image').style.backgroundImage,'url("/avatar (1).png")');assert.equal(prop(c,'crd').class['crd--horizontal'],true);assert.equal(prop(c,'crd').class['crd--belt'],true);
});

test('CSS image values are quoted and escaped; absent images do not request an undefined URL', () => {
    assert.equal(presentation.backgroundImage(undefined),'none');assert.equal(presentation.backgroundImage('  '),'none');
    assert.equal(presentation.backgroundImage('a"b\\c\n.png'),String.raw`url("a\"b\\c\a .png")`);
    const data='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"></svg>';
    assert.equal(presentation.backgroundImage(data),'url("data:image/svg+xml,<svg xmlns=\\"http://www.w3.org/2000/svg\\"></svg>")');
});

test('Empty State actions are non-submit buttons, retain labels and reject outdated actions', () => {
    const c=component('empty-state','EUIEmptyState');c.primaryAction='Create';c.secondaryAction='Browse';c.icon='x-mark';
    const events=[];c.primaryClick={emit:()=>events.push('primary')};c.secondaryClick={emit:()=>events.push('secondary')};
    const buttons=nodes(c.render(),n=>n.tag==='eui-button');assert.deepEqual(buttons.map(n=>n.props.nativeAttrs.type),['button','button']);
    assert.equal(nodes(c.render(),n=>n.tag==='eui-icon')[0].props['aria-hidden'],'true');
    buttons[0].props.onClick();c.primaryAction='Replacement';buttons[0].props.onClick();buttons[1].props.onClick();assert.deepEqual(events,['primary','secondary']);
    c.primaryAction='  ';c.secondaryAction={};c.icon=null;assert.equal(nodes(c.render(),n=>n.tag==='eui-button'||n.tag==='eui-icon').length,0);
});

test('Feed tolerates non-array datasets and malformed rows without losing valid items in any mode', () => {
    const c=component('feed','EUIFeed');const data=[null,undefined,42,[],{Title:'Valid',description:'Description'}];c.data=data;
    for(const [mode,cls] of [['timeLine','fd--time-line'],['events','fd--events'],['comment','fd--comment'],['career','fd--career'],['bad','fd--time-line']]) {
        c.mode=mode;assert.equal(view(c,cls).length,1);assert.match(text(view(c,cls)[0]),/Valid/);
    }
    assert.equal(c.data,data);c.data='invalid';assert.equal(view(c,'fd--time-line').length,0);
});

test('Feed comment dates never invent a 1900 date or render NaN years; recent comments avoid duplicate ago', () => {
    const c=component('feed','EUIFeed');c.mode='comment';c.data=[{Title:'Absent'},{Title:'Invalid',date:'not a date'},{Title:'Invalid object',date:new Date(NaN)},{Title:'Recent',date:new Date()}];
    const dates=view(c,'date');assert.deepEqual(dates.slice(0,3).map(text),['','','']);assert.deepEqual(dates.slice(0,3).map(n=>n.props.title),[undefined,undefined,undefined]);assert.equal(text(dates[3]),'Just now');
});

test('Feed career rows preserve valid dates and descriptions while ignoring invalid durations and malformed nested rows', () => {
    const c=component('feed','EUIFeed');c.mode='career';c.data=[{Title:'Valid',date:new Date(2024,0,1),dueDate:new Date(2024,1,1),careerData:[null,{Title:'Job',start:'bad',end:'2024-01-10'},{Title:'Valid job',start:new Date(2024,0,1),end:new Date(2024,0,8)}]},{Title:'Reversed',date:new Date(2024,1,1),dueDate:new Date(2024,0,1),careerData:'bad'}];
    assert.deepEqual(view(c,'time-start').map(text),['Jan 2024','Feb 2024']);assert.deepEqual(view(c,'time-end').map(text),['Feb 2024','Jan 2024']);assert.deepEqual(view(c,'time-length').map(text),['1mo','','','']);assert.deepEqual(view(c,'time').map(text),['','1w']);assert.equal(view(c,'career-row').length,2);
});

test('Feed uses literal avatar URLs and decorative event icons while preserving consumer text', () => {
    const c=component('feed','EUIFeed');c.data=[{Title:'Task',description:'Created',avatar:'x (1).png',icon:'check',iconColor:'red'}];c.mode='comment';assert.equal(prop(c,'avatar').style['background-image'],'url("x (1).png")');
    c.mode='events';const icon=nodes(c.render(),n=>n.tag==='eui-icon')[0];assert.equal(icon.props.name,'check');assert.equal(icon.props['aria-hidden'],'true');assert.equal(prop(c,'icon').style.backgroundColor,'red');
});

test('Stat renders current data directly, keeps zero and false visible, rejects unsupported values without mutating data', () => {
    const c=component('stat','EUIStat');c.orientation='invalid';const record={Zero:0,False:false,Text:'A',Bad:{},Missing:null,Infinite:Infinity};c.data=record;
    assert.equal(prop(c,'stt').class['stt--horizontal'],true);assert.deepEqual(view(c,'stat--data').map(text),['0','false','A','','','']);assert.equal(c.data,record);
    c.data={New:4};assert.deepEqual(view(c,'stat--title').map(text),['New']);assert.deepEqual(view(c,'stat--data').map(text),['4']);
    for(const invalid of ['abc',[],new Date(),null]){c.data=invalid;assert.equal(view(c,'stat--item').length,0);}
});

test('Icon falls back to micro for invalid type and restores missing-icon native attributes without adding a focus owner', () => {
    const registry=Object.create({'micro/inherited':'<svg>inherited</svg>'});registry['micro/check']='<svg fill="none"></svg>';
    const {EUIIcon}=evaluateSource(join(root,'src/components/icon/icon.tsx'),id=>{
        if(id==='@stencil/core')return {Component:()=>()=>{},Element:()=>()=>{},Prop:()=>()=>{},State:()=>()=>{},Watch:()=>()=>{},h:(tag,props,...children)=>({tag,props,children})};
        if(id==='../../../packages/icons/lookup')return {lookupIcon:(type,name)=>Object.hasOwn(registry,`${type}/${name}`)?registry[`${type}/${name}`]:''};
        if(id==='./iconPaint')return helper('src/components/icon/iconPaint.ts');
        if(id.endsWith('/nativeAttributes'))return helper('packages/core/utils/helpers/nativeAttributes.ts');
        if(id.endsWith('/parseStyle'))return helper('packages/core/utils/helpers/parseStyle.ts');throw new Error(id);
    });
    const c=new EUIIcon();c.hostEl={attributes:[],id:'owner',getAttribute:key=>key==='role'?'img':null};c.nativeAttrs={title:'icon hint',id:'owner',role:'img',tabindex:0};c.name='check';c.type='wrong';c.componentWillLoad();assert.equal(c.render().props.class,'icon-wrapper icon-micro');assert.match(c.svg,/currentColor/);
    c.name='inherited';c.nameOrTypeChanged();assert.equal(c.svg,'');const missing=c.render();assert.equal(missing.props.title,'icon hint');assert.equal(missing.props.id,undefined);assert.equal(missing.props.role,undefined);assert.equal(missing.props.tabindex,undefined);assert.equal(missing.props['aria-hidden'],'true');
});

test('Shared style parser tolerates malformed non-string runtime values', () => {
    const {parseStyleString}=helper('packages/core/utils/helpers/parseStyle.ts');for(const value of [null,{},[],true,42])assert.equal(parseStyleString(value),undefined);
    assert.deepEqual(parseStyleString('color:red'),{color:'red'});
});

test('Checkbox ignores malformed states and cycles only valid unique states in caller order', () => {
    const c=component('checkbox','EUICheckbox');c.value='bad';c.states=[null,'partial','garbage','partial','true','false'];c.hostEl.dispatchEvent=()=>true;const changes=[];c.valueChange={emit:v=>changes.push(v)};c.componentWillLoad();
    assert.equal(prop(c,'chk').class['chk--null'],true);assert.equal(c.currentIcon,'');assert.equal(c.value,'bad');
    c.toggle();c.toggle();c.toggle();c.toggle();assert.deepEqual(changes,['partial','true','false','partial']);
    c.states=null;c.toggle();c.states=['bad'];c.toggle();assert.equal(changes.length,4);
});

test('Toggle skips malformed options but preserves original selected indices, island geometry and keyboard direction', () => {
    const c=component('toggle','EUIToggle');c.data=[null,{text:'A'},false,{text:'B'}];c.defaultValue=1;const calls=[],focus=[];
    c.valueChanged={emit:v=>calls.push(v)};c.hostEl.querySelectorAll=()=>[{offsetLeft:0,offsetWidth:30,focus:()=>focus.push(1)},{offsetLeft:30,offsetWidth:50,focus:()=>focus.push(3)}];c.componentWillLoad();
    assert.deepEqual(view(c,'item').map(n=>n.props.tabindex),[0,-1]);c.moveIsland();assert.equal(c.islandWidth,30);
    const choices=view(c,'item');choices[0].props.onKeyDown({key:'ArrowRight',preventDefault(){},currentTarget:{closest:()=>null}});assert.equal(c.value,3);assert.deepEqual(calls,[3]);assert.deepEqual(focus,[3]);assert.equal(c.islandX,30);assert.equal(c.islandWidth,50);
    c.data=[null,{text:'Replacement'}];choices[0].props.onClick();assert.deepEqual(calls,[3]);c.moveIsland();assert.equal(c.islandWidth,0);
});

test('Toggle safely renders empty or invalid datasets and never commits a malformed index', () => {
    const c=component('toggle','EUIToggle');c.data=null;c.valueChanged={emit:()=>assert.fail('invalid selection')};c.componentWillLoad();assert.equal(view(c,'item').length,0);c.select(0);
    c.data=[{text:'A'}];for(const index of [-1,.5,NaN,Infinity,'0',1])c.select(index);assert.equal(c.value,0);
});
