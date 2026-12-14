import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { component, nodes, withClass, evaluateSource, root } from '../helpers/component-source.mjs';
const { joinIdRefs, FieldLabelBridge } = evaluateSource(join(root,'packages/core/utils/helpers/accessibility.ts'),id=>{
    if(id==='./lifecycle')return evaluateSource(join(root,'packages/core/utils/helpers/lifecycle.ts'),name=>{throw new Error(name);});
    throw new Error(id);
});

const native = (c, tag) => nodes(c.render(), n => n.tag === tag)[0];
function attributes(host, values) {
    host.attributes = Object.entries(values).map(([name,value]) => ({name,value}));
    host.getAttribute = name => values[name] ?? null;
    host.id = values.id ?? '';
}

const fields = [['input','EUIInput'], ['textarea','EUITextarea']];
for (const [folder,name] of fields) {
    test(`${folder}: host IDs are not copied; explicit native IDs, placeholder and consumer names remain available`, () => {
        const c = component(folder,name);
        attributes(c.hostEl,{id:'customer','aria-label':'Customer'});
        c.placeholder = 'Enter customer';
        const first = native(c,folder).props;
        assert.notEqual(first.id,'customer');
        assert.equal(first.placeholder,'Enter customer');
        assert.equal(first['aria-label'],'Customer');
        assert.equal(native(c,folder).props.id,first.id);
        const other = component(folder,name);
        assert.notEqual(native(other,folder).props.id,first.id);
        c.nativeAttrs = {id:'customer-field',placeholder:'Explicit','aria-label':'Preferred'};
        const explicit = native(c,folder).props;
        assert.equal(explicit.id,'customer-field');
        assert.equal(explicit.placeholder,'Explicit');
        assert.equal(explicit['aria-label'],'Preferred');
        c.nativeAttrs.id='customer';
        assert.equal(native(c,folder).props.id,first.id);
        c.nativeAttrs.id='unrelated';
        c.hostEl.getRootNode=()=>({getElementById:()=>({tagName:'INPUT'})});
        assert.equal(native(c,folder).props.id,first.id);
    });
    test(`${folder}: visible feedback is described by a unique stable ID without discarding consumer descriptions`, () => {
        const c = component(folder,name);
        c.nativeAttrs={'aria-describedby':'hint hint more','aria-invalid':'grammar'};
        c.invalid=true; c.errorMessage='Invalid value';
        let output=c.render();
        const p=nodes(output,withClass('alert-text'))[0];
        assert.ok(p.props.id);
        assert.equal(nodes(output,n=>n.tag===folder)[0].props['aria-describedby'],`hint more ${p.props.id}`);
        assert.equal(nodes(output,n=>n.tag===folder)[0].props['aria-invalid'],'true');
        assert.equal(nodes(output,n=>n.props.name==='exclamation-triangle')[0].props['aria-hidden'],'true');
        c.errorMessage=''; output=c.render();
        assert.equal(nodes(output,withClass('alert-text')).length,0);
        assert.equal(nodes(output,n=>n.tag===folder)[0].props['aria-describedby'],'hint more');
        c.invalid=false;
        assert.equal(native(c,folder).props['aria-invalid'],'grammar');
    });
    test(`${folder}: named keyboard actions reuse existing value/lock handlers and preserve password action identity`, () => {
        const c=component(folder,name); c.type='number'; c.value='2';
        let action=nodes(c.render(),withClass('number-up'))[0];
        assert.equal(action.props.role,'button'); assert.equal(action.props.tabindex,0); assert.equal(action.props['aria-label'],'Increase value');
        const press=(node,key,repeat=false)=>{let prevented=false;node.props.onKeyDown({key,repeat,preventDefault(){prevented=true;}});return prevented;};
        assert.equal(press(action,'Tab'),false); assert.equal(c.value,'2');
        assert.equal(press(action,'Enter'),true); assert.equal(c.value,'3');
        assert.equal(press(action,' ',true),true); assert.equal(c.value,'3');
        c.readonly=true;press(action,' ');assert.equal(c.value,'3');
        c.readonly=false; c.type='password';
        let password=nodes(c.render(),n=>n.props.name==='eye')[0];
        assert.equal(password.props['aria-label'],'Show password');
        press(password,' ');const hidden=nodes(c.render(),n=>n.props.name==='eye-slash')[0];
        assert.equal(hidden.props['aria-label'],'Hide password');assert.equal(hidden.props.key,password.props.key);
        c.disabled=true;press(hidden,'Enter');assert.equal(c.passwordVisible,true);
        c.disabled=false;const clear=nodes(c.render(),withClass('clear-button'))[0];
        press(clear,'Enter');assert.equal(c.value,'');
        c.hostEl.closest=()=>({getAttribute:()=> 'fa-IR'});c.value='test';
        assert.equal(nodes(c.render(),withClass('clear-button'))[0].props['aria-label'],'پاک کردن مقدار');
    });
}

test('all four composed text controls keep the outer host ID and forward explicit native ID only through the Input contract', () => {
    for (const [folder,name] of [['dropdown','EUIDropdown'],['autocomplete','EUIAutoComplete'],['chips','EUIChips'],['datepicker','EUIDatepicker']]) {
        const c=component(folder,name); attributes(c.hostEl,{id:'outer','aria-label':'Selection',name:'selection'});
        c.nativeAttrs={id:'native-field','aria-describedby':'hint'};
        c.componentWillLoad?.();
        const input=native(c,'eui-input').props;
        assert.equal(input.id,undefined,folder); assert.equal(input.nativeAttrs.id,'native-field',folder);
        assert.equal(input['aria-label'],'Selection',folder);assert.equal(input['aria-describedby'],'hint',folder);assert.equal(input.name,undefined,folder);
    }
});

test('Checkbox exposes one role owner with consumer naming and checked state; hidden native control and artwork are not focus targets', () => {
    const c=component('checkbox','EUICheckbox');
    attributes(c.hostEl,{id:'choice','aria-label':'Choice'});
    c.nativeAttrs={'aria-labelledby':'caption','aria-describedby':'help'};
    c.value='partial';c.componentWillLoad();
    const label=native(c,'label').props;const input=native(c,'input').props;
    assert.equal(label.role,'checkbox');assert.equal(label['aria-checked'],'mixed');assert.equal(label['aria-label'],'Choice');
    assert.equal(label['aria-labelledby'],'caption');assert.equal(label['aria-describedby'],'help');assert.equal(label.tabindex,0);
    assert.equal(input.id,undefined);assert.equal(input['aria-label'],undefined);assert.equal(input['aria-checked'],undefined);assert.equal(input['aria-hidden'],'true');assert.equal(input.tabindex,-1);
    assert.equal(native(c,'eui-icon').props['aria-hidden'],'true');
    c.disabled=true;assert.equal(native(c,'label').props.tabindex,-1);
});

test('passive value indicators expose bounded range semantics and do not duplicate consumer names on visual children', () => {
    const progress=component('progress-bar','EUIProgressbar');
    attributes(progress.hostEl,{id:'progress','aria-label':'Upload'});progress.value=1.5;
    const p=progress.render();assert.equal(p.props.role,'progressbar');assert.equal(p.props['aria-valuenow'],100);assert.equal(p.props['aria-label'],'Upload');
    assert.equal(native(progress,'div').props.id,undefined);assert.equal(native(progress,'div').props['aria-label'],undefined);
    progress.value=NaN;assert.equal(progress.render().props['aria-valuenow'],0);
    const knob=component('knob','EUIKnob');knob.min=-10;knob.max=10;knob.value=20;knob.isPercent=true;
    let k=knob.render();assert.equal(k.props.role,'meter');assert.equal(k.props['aria-valuemin'],-10);assert.equal(k.props['aria-valuemax'],10);assert.equal(k.props['aria-valuenow'],10);assert.equal(k.props['aria-valuetext'],'10%');
    knob.max=-20;k=knob.render();assert.equal(k.props['aria-valuemin'],0);assert.equal(k.props['aria-valuemax'],100);assert.equal(k.props['aria-valuenow'],0);
    assert.equal(native(knob,'svg').props['aria-hidden'],'true');
});

test('Icon host owns action role, name and focus; explicit artwork cannot introduce a second focus stop', () => {
    // Load the actual Icon renderer with a tiny registry fixture; paint and SVG
    // registry behavior are independently tested by the existing icon suite.
    const helper = path => evaluateSource(join(root,path),id=>{throw new Error(id);});
    const { EUIIcon }=evaluateSource(join(root,'src/components/icon/icon.tsx'),id=>{
        if(id==='@stencil/core')return { Component:()=>()=>{},Element:()=>()=>{},Prop:()=>()=>{},State:()=>()=>{},Watch:()=>()=>{},h:(tag,props,...children)=>({tag,props,children}) };
        if(id.endsWith('/nativeAttributes'))return helper('packages/core/utils/helpers/nativeAttributes.ts');
        if(id.endsWith('/parseStyle'))return helper('packages/core/utils/helpers/parseStyle.ts');
        if(id==='../../../packages/icons/lookup')return {lookupIcon:()=>''};
        if(id==='./iconPaint')return helper('src/components/icon/iconPaint.ts');
        throw new Error(id);
    });
    const icon=new EUIIcon();icon.hostEl={};attributes(icon.hostEl,{id:'action',role:'button',tabindex:'0','aria-label':'Clear'});icon.svg='<svg></svg>';
    icon.nativeAttrs={role:'img',tabindex:0,'aria-label':'Artwork',id:'action'};
    const output=icon.render();assert.equal(output.props.role,undefined);assert.equal(output.props.tabindex,undefined);assert.equal(output.props.id,undefined);assert.equal(output.props['aria-hidden'],'true');
    icon.svg='';assert.equal(icon.render().props['aria-hidden'],'true');
});

function fakeElement(initial={}) {
    const attrs=new Map(Object.entries(initial));
    return {isConnected:true, id:initial.id??'', getAttribute:key=>attrs.get(key)??null,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),contains:()=>false};
}
test('label bridge restores only owned references, reconnects without duplicate listeners and preserves explicit names', () => {
    const label=Object.assign(new EventTarget(),{htmlFor:'field',control:null,id:'caption',textContent:'Customer'});
    const host=fakeElement({id:'field'});const field=fakeElement();
    const root={querySelectorAll:()=>[label],getElementById:id=>id==='field'?host:id==='caption'?label:null};
    host.getRootNode=()=>root;
    let clicks=0;const bridge=new FieldLabelBridge();
    bridge.sync(host,field,()=>clicks++);
    assert.equal(field.getAttribute('aria-labelledby'),'caption');
    const write = field.setAttribute; let writes=0; field.setAttribute=(...args)=>{writes++;write(...args);};
    bridge.sync(host,field,()=>clicks++);assert.equal(writes,0);label.dispatchEvent(new Event('click'));assert.equal(clicks,1);
    field.setAttribute('aria-labelledby','consumer');bridge.clear();
    assert.equal(field.getAttribute('aria-labelledby'),'consumer');label.dispatchEvent(new Event('click'));assert.equal(clicks,1);
    field.removeAttribute('aria-labelledby');field.setAttribute('aria-label','Explicit');bridge.sync(host,field,()=>clicks++);
    assert.equal(field.getAttribute('aria-labelledby'),null);bridge.clear();
    assert.equal(joinIdRefs('one two','two three',undefined),'one two three');
});


test('Checkbox shadow names and descriptions use reflected element references where available, with text fallback and cleanup', () => {
    const host=fakeElement({id:'choice'});
    const caption={id:'caption',textContent:'Accept terms'}, help={id:'help',textContent:'Required agreement'};
    const root={querySelectorAll:()=>[],getElementById:id=>({choice:host,caption,help})[id]??null};
    host.getRootNode=()=>root;host.closest=()=>null;
    for (const supported of [false,true]) {
        const target=fakeElement({'aria-labelledby':'caption','aria-describedby':'help'});
        target.getRootNode=()=>({getElementById:()=>null});
        if(supported)for(const [property,attribute] of [['ariaLabelledByElements','aria-labelledby'],['ariaDescribedByElements','aria-describedby']]){
            let refs=null;
            Object.defineProperty(target,property,{get:()=>refs,set:value=>{refs=value;target.setAttribute(attribute,'');}});
        }
        const bridge=new FieldLabelBridge();bridge.sync(host,target,()=>{},true);
        if(supported){assert.deepEqual(target.ariaLabelledByElements,[caption]);assert.deepEqual(target.ariaDescribedByElements,[help]);}
        else{assert.equal(target.getAttribute('aria-label'),'Accept terms');assert.equal(target.getAttribute('aria-description'),'Required agreement');}
        bridge.clear();
        assert.equal(target.getAttribute('aria-labelledby'),'caption');assert.equal(target.getAttribute('aria-describedby'),'help');
        assert.equal(target.getAttribute('aria-label'),null);assert.equal(target.getAttribute('aria-description'),null);
    }
});
