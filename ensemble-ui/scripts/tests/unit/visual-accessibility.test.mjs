import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
import { root, component } from '../helpers/component-source.mjs';
import { expandSharedStyles, withoutComments, readSemanticTokens } from '../../validation/audit-tokens.mjs';

const read = file => readFileSync(join(root, file), 'utf8');
const css = name => {
    const path = `src/components/${name}/${name}.scss`;
    return postcss.parse(withoutComments(expandSharedStyles(root, join(root,path), read(path))));
};
const colors = Object.fromEntries([...read('packages/core/theme/tokens.scss').matchAll(/(--color-[\w-]+):\s*(#[\da-f]{6})/gi)].map(m => [m[1], m[2]]));
const roles = readSemanticTokens(root);
const luminance = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4),0);
const ratio = (a,b) => {const values=[luminance(colors[a]),luminance(colors[b])].sort((a,b)=>a-b);return (values[1]+.05)/(values[0]+.05);};
const role = (name,mode) => roles['--eui-'+name][mode];
const rule = (tree, selector) => {
    const result=[];tree.walkRules(r=>{if(r.selector.replace(/\s+/g,' ')===selector.replace(/\s+/g,' '))result.push(r);});return result[0];
};
const value = (rule, prop) => rule.nodes.filter(n=>n.type==='decl'&&n.prop===prop).at(-1)?.value;
const reduced = (tree, selector, prop) => {
    let found=false;tree.walkAtRules('media',r=>{if(r.params==='(prefers-reduced-motion: reduce)') {
        if(r.parent.type==='rule'&&r.parent.selector.includes(selector)&&value(r,prop)==='none')found=true;
        r.walkRules(s=>{if(s.selector.includes(selector)&&value(s,prop)==='none')found=true;});
    }});return found;
};

test('Default selection, popup, and status text pairs reach 4.5:1 in both schemes',()=>{
    const pairs=[['selection-text','selection-surface'],['popup-hover-text','popup-hover-background'],...['primary','info','success','danger','warning','pending'].map(s=>[`status-${s}-text`,`status-${s}-surface`])];
    for(const mode of ['light','dark'])for(const [fg,bg] of pairs)assert.ok(ratio(role(fg,mode),role(bg,mode))>=4.5,`${mode} ${fg}`);
});
test('Default readable secondary, accent and validation colors reach 4.5:1 against their scheme surface; focus reaches 3:1',()=>{
    for(const mode of ['light','dark']){
        for(const fg of ['text-muted','text-accent','field-invalid','field-valid'])assert.ok(ratio(role(fg,mode),role('surface',mode))>=4.5,`${mode} ${fg}`);
        assert.ok(ratio(role('focus-border',mode),role('surface',mode))>=3);
    }
});
test('Filled button text contrasts with default backgrounds in resting, hover and active states',()=>{
    const tree=css('button');const variantNames=['primary','info','success','warning','danger'];
    const primitive = expr => [...expr.matchAll(/--color-[\w-]+/g)].at(-1)?.[0];
    for(const name of variantNames){
        const r=rule(tree,`.btn--${name},\nbutton[variant="${name}"]`);
        assert.ok(r,name);
        for(const state of [r,...r.nodes.filter(n=>n.type==='rule'&&/:(hover|active)/.test(n.selector))]){
            const fg=primitive(value(state,'color')),bg=primitive(value(state,'background-color'));
            assert.ok(fg&&bg&&ratio(fg,bg)>=4.5,`${name} ${state.selector}`);
        }
    }
});
test('Chips constrains the flex item itself, wraps whole preview pills, and reserves only a compact idle editor',()=>{
    const tree=css('chips');
    const box=rule(tree,':where(eui-chips) .chips-box');
    assert.equal(value(box,'flex-wrap'),'wrap');assert.equal(value(box,'overflow'),'clip');assert.equal(value(box,'container'),'eui-chips-preview / inline-size');
    const wrapper=rule(tree,':where(eui-chips) .chips .input-wrapper .input .chips-box .chip-container');
    assert.equal(value(wrapper,'max-width'),'min(9ch, 100%)');
    const chip=rule(tree,':where(eui-chips) .chips .input-wrapper .input .chips-box .chip');
    assert.equal(value(chip,'block-size'),value(box,'block-size'));
    const idle=rule(tree,':where(eui-chips) .chips .input-wrapper .input:has(.chips-cover) > input');
    assert.equal(value(idle,'padding-inline'),'var(--space-sm)');
    let narrow=false;tree.walkAtRules('container',r=>{if(r.params.startsWith('eui-chips-preview'))narrow=true;});assert.ok(narrow);
});
test('Each of the four showcase navigation lists is in case-insensitive alphabetical source order',()=>{
    for(const app of ['ensemble-angular','ensemble-angular-web','ensemble-react','ensemble-vue']){
        if(!existsSync(join(root,'..',app)))continue;
        const angular=app.startsWith('ensemble-angular');
        const text=readFileSync(join(root,'..',app,angular?'src/app/app.html':'src/docs.ts'),'utf8');
        const labels=[...text.matchAll(angular?/<eui-button\b[^>]*>([^<]+)<\/eui-button>/g:/label: '([^']+)'/g)].map(m=>m[1].toLowerCase());
        assert.ok(labels.length>=30,app);assert.deepEqual(labels,[...labels].sort(),app);assert.equal(new Set(labels).size,labels.length);
    }
});
test('Detached popup motion and loading animation honor reduced motion without hiding the overlays',()=>{
    for(const [name,sel] of [['autocomplete','.eui-autocomplete-suggestions'],['dropdown','.eui-dropdown-suggestions'],['chips','.eui-chips-suggestions'],['datepicker','.eui-datepicker-menu'],['color-picker','.eui-color-picker-popup']]){
        const tree=css(name);assert.ok(reduced(tree,sel,'transition'),name);
        if(['autocomplete','dropdown','chips'].includes(name))assert.ok(reduced(tree,'.rotate','animation'),name);
    }
    for(const [name,sel] of [['slider','.sld'],['progress-bar','.prg'],['snackbar','.snck'],['toggle','.island'],['icon','svg'],['input','.input'],['textarea','.textarea']])assert.ok(reduced(css(name),sel,'transition'),name);
});
test('Knob snaps to the accepted value on reduced motion and can stop an already running animation',()=>{
    const c=component('knob','EUIKnob');let reducedMotion=false, callback, canceled=0;
    c.hostEl.ownerDocument={defaultView:{matchMedia:()=>({matches:reducedMotion}),
        requestAnimationFrame:fn=>{callback=fn;return 1;},cancelAnimationFrame:()=>{canceled++;}}};
    c.progressPath={style:{},getTotalLength:()=>100};c.value=25;c.componentDidLoad();
    c.value=75;c.onValueChanged();assert.equal(typeof callback,'function');assert.ok(c.currentPercent<.75);
    reducedMotion=true;callback();assert.equal(c.progressPath.style.strokeDasharray,'75 100');
    c.value=0;c.onValueChanged();assert.equal(c.progressPath.style.strokeDasharray,'0 100');assert.equal(canceled,0);
    assert.equal(c.progressPath.style.strokeOpacity,'0');
});
test('Input and Textarea use their existing border for focus; errors retain a non-color pattern',()=>{
    for(const name of ['input','textarea']){
        const tree=css(name);const base=`:where(eui-${name}) > .${name}-wrapper .${name}`;
        const focus=rule(tree,`${base}:focus-within`);
        assert.match(value(focus,'border-color'),new RegExp(`^var\\(--eui-${name}-focus-border`));
        for(const property of ['outline','outline-offset','box-shadow','border','border-width'])assert.equal(value(focus,property),undefined);
        assert.equal(value(rule(tree,`${base}.danger:focus-within`),'border-style'),'dashed');
        let system=false;tree.walkAtRules('media',r=>{if(r.params==='(forced-colors: active)')r.walkRules(x=>{if(x.selector===`${base}:focus-within`&&value(x,'border-color')==='Highlight')system=true;});});assert.ok(system);
        assert.equal(value(rule(tree,`:where(eui-${name}) > .${name}-wrapper:not(:has(.alert.danger)) .${name}.danger`),'border-style'),'dashed');
    }
});
test('Compact Checkbox and Slider preserve their visual size variants while reserving a 24px pointer target',()=>{
    const checkbox=css('checkbox');assert.match(value(rule(checkbox,':host'),'min-inline-size'),/24px/);assert.match(value(rule(checkbox,'.chk::after'),'inline-size'),/24px/);
    for(const [size,space] of [['sm','xs'],['md','md'],['lg','xl']]){
        const r=rule(css('slider'),`&.sld--${size}`);assert.equal(value(r,'height'),`var(--space-${space})`);assert.match(value(r,'padding-block'),/24px/);
    }
});
test('Selected navigation and keyboard option states keep non-color markers and forced-color rules',()=>{
    for(const [name,sel] of [['tab',':where(eui-tab) > .tb .selected-tab .title'],['toggle',':where(eui-toggle) > .tgl .item.selected'],['paginator',':where(eui-paginator) > .pg .item[aria-current="page"]'],['tree',':where(eui-tree) .tree li[aria-selected="true"] > .tree-item > .title']]){
        const tree=css(name);assert.equal(value(rule(tree,sel),'text-decoration'),'underline');let forced=false;tree.walkAtRules('media',r=>{if(r.params==='(forced-colors: active)')forced=true;});assert.ok(forced,name);
    }
});


test('Normal-mode navigation and popup focus use shared hover colors; forced colors retain a visible fallback',()=>{
    const names=['breadcrumb','calendars','chips','datepicker','dropdown','autocomplete','paginator','side-nav','stepper','tab','toggle','tree'];
    for(const name of names){
        const tree=css(name);let normal=0,system=0;
        tree.walkRules(r=>{
            if(!/focus-visible|keyboard-active/.test(r.selector))return;
            let forced=false;for(let p=r.parent;p;p=p.parent)if(p.type==='atrule'&&p.name==='media'&&p.params==='(forced-colors: active)')forced=true;
            if(forced){if(value(r,'outline')?.includes('Highlight'))system++;return;}
            if(value(r,'outline')==='none')normal++;
            assert.ok(!value(r,'outline')||value(r,'outline')==='none',`${name}: ${r.selector}`);
            assert.equal(value(r,'box-shadow'),undefined,`${name}: ${r.selector}`);
        });
        assert.ok(normal&&system,name);
    }
});
test('Bordered controls retain border geometry and native range / forced-color exceptions',()=>{
    const button=rule(css('button'),'eui-button button.btn:focus-visible');
    assert.equal(value(button,'border-color'),'currentColor');assert.equal(value(button,'outline'),'none');
    const checkbox=rule(css('checkbox'),'.chk:focus-visible');assert.match(value(checkbox,'border-color'),/--eui-checkbox-focus-color/);assert.equal(value(checkbox,'outline'),'none');
    const picker=css('color-picker');const trigger=rule(picker,':where(eui-color-picker) > .clp:has(> [role="button"]:focus-visible)');assert.match(value(trigger,'border-color'),/--eui-focus-border/);
    const range=rule(picker,'.eui-color-picker-popup :is(.hue-slider, .color-channel input):focus-visible');assert.match(value(range,'outline'),/solid currentColor/);
});


test('Slider rounds the visible track independently of pointer padding and preserves the fill token on focus',()=>{
    const tree=css('slider');const outer=rule(tree,':where(eui-slider) > .sld');
    const track=rule(tree,'.sld--track'),fill=rule(tree,'.sld--value');
    assert.equal(value(outer,'background-clip'),undefined);
    assert.equal(value(outer,'background-color'),undefined);
    assert.equal(value(track,'height'),'100%');assert.equal(value(track,'overflow'),'hidden');
    assert.equal(value(track,'border-radius'),value(fill,'border-radius'));
    assert.match(value(track,'background-color'),/--eui-slider-track/);
    assert.match(value(fill,'background-color'),/--eui-slider-fill/);
    assert.match(value(rule(tree,':where(eui-slider) > .sld:focus-visible .sld--track'),'background-color'),/--eui-text-muted/);
    for(const [size,space] of [['sm','xs'],['md','md'],['lg','xl']]){
        const r=rule(tree,`&.sld--${size}`);
        const focus=r.nodes.find(n=>n.type==='rule'&&n.selector==='&:focus-visible');
        assert.equal(value(focus,'height'),`calc(2 * var(--space-${space}))`);
        assert.match(value(focus,'padding-block'),/24px/);
    }
    tree.walkRules(r=>{if(r.selector.includes('focus-visible')&&r.selector.includes('.sld--value'))assert.equal(value(r,'background-color'),undefined);});
});

test('Slider renders initial accepted fill inside the rounded track for every visual size and ownership mode',()=>{
    for(const size of ['sm','md','lg'])for(const mode of ['controlled','uncontrolled']){
        const c=component('slider','EUISlider');c.size=size;c.valueMode=mode;c.value=.5;c.defaultValue=.25;c.styleValue='width:40vw;';c.componentWillLoad();
        const bar=c.render().children[0];const track=bar.children[0];const fill=track.children[0];
        assert.equal(bar.props.role,'slider');assert.equal(bar.props.style.width,'40vw');
        assert.equal(track.props.class,'sld--track');assert.equal(fill.props.class,'sld--value');
        assert.equal(fill.props.style.width,mode==='controlled'?'50%':'25%');
    }
});
