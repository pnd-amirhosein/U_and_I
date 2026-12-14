// Page functions are serialized by Playwright. No external page-side globals
// except the real DOM and the existing, explicitly served fixture modules.
export async function mountA11y({c,tags}){
  document.documentElement.dir=c.profile.direction;
  document.documentElement.lang='en'; // English labels in both directions; RTL is a layout test.
  document.documentElement.dataset.euiScheme=c.profile.scheme;
  // Match the consumer canvas to the selected theme, without changing component styles.
  document.body.style.backgroundColor=c.profile.scheme==='dark'?'var(--eui-surface, var(--color-neutral-900))':'var(--eui-surface, var(--color-neutral-50))';
  document.body.style.color=c.profile.scheme==='dark'?'var(--eui-text, var(--color-neutral-100))':'var(--eui-text, var(--color-neutral-800))';
  const {registerNative}=await import('/scripts/framework/native-fixture.mjs');
  const {loadVisualFonts}=await import('/scripts/qa/visual-fixture.mjs');
  const registered=await registerNative(c.mode,tags,customElements,p=>import(p),window);
  await loadVisualFonts();
  const main=document.querySelector('main');
  const add=(tag,props={},text)=>{const el=document.createElement(tag);Object.assign(el,props);if(text)el.textContent=text;main.append(el);return el;};
  // A real keyboard start/end boundary, not programmatic focus setup.
  const named=(name,props={})=>({...props,nativeAttrs:{'aria-label':name}});
  const id=c.scene.id;
  if(id==='text'){
    add('eui-input',named('Account name',{defaultValue:'Ada',noClearButton:true}));
    add('eui-input',named('Readonly name',{defaultValue:'Readonly',readonly:true,noClearButton:true}));
    add('eui-input',named('Disabled name',{defaultValue:'Disabled',disabled:true,noClearButton:true}));
    add('eui-textarea',named('Notes',{defaultValue:'A note',noClearButton:true}));
    const save=add('eui-button',{},'Save');save.addEventListener('click',e=>{if(e.isTrusted)window.qaA11y.activation++;});
  }else if(id==='checkbox'){
    add('eui-checkbox',{defaultValue:'partial',valueMode:'uncontrolled'},'Consent');
    add('eui-checkbox',{defaultValue:'false',disabled:true},'Unavailable');
  }else if(id==='slider')add('eui-slider',named('Volume',{defaultValue:.25,valueMode:'uncontrolled'}));
  else if(id==='tabs')add('eui-tab',named('Sections',{data:[{title:'One'},{title:'Two'}],defaultValue:0,valueMode:'uncontrolled'}));
  else if(id==='dropdown')add('eui-dropdown',named('Country',{data:['Alpha','Beta'],defaultSelection:'Alpha',noClearButton:true}));
  else throw Error('Unknown accessibility scene');
  // All fixture controls fit the available inline space; no hiding overflow.
  const end=add('button',{id:'qa-a11y-end',type:'button'},'After controls');
  end.style.justifySelf='start';
  window.qaA11y={keys:0,activation:0};
  document.addEventListener('keydown',e=>{if(e.isTrusted)window.qaA11y.keys++;},true);
  await Promise.all([...main.children].filter(e=>e.localName.startsWith('eui-')).map(e=>typeof e.componentOnReady==='function'?e.componentOnReady():Promise.resolve()));
  await loadVisualFonts();return registered;
}
export function focusStyle(el){
  const css=getComputedStyle(el),r=el.getBoundingClientRect();
  return {borderColor:css.borderTopColor,borderWidth:css.borderTopWidth,borderStyle:css.borderTopStyle,outlineColor:css.outlineColor,outlineWidth:css.outlineWidth,outlineStyle:css.outlineStyle,shadow:css.boxShadow,w:r.width,h:r.height,focusVisible:el.matches(':focus-visible'),focusWithin:el.matches(':focus-within')};
}
export function sampleSolidText(el){
  // Resolve only plain sRGB colors and simple solid background stacks. Refuse
  // unsupported cases instead of claiming a contrast pass on an approximation.
  const rgba=s=>{const match=/^rgba?\(([^)]+)\)$/.exec(s);if(!match)throw Error(`Unsupported computed color: ${s}`);const v=match[1].split(',').map(Number);if(![3,4].includes(v.length)||v.some(n=>!Number.isFinite(n))||v.slice(0,3).some(n=>n<0||n>255)||(v[3]!==undefined&&(v[3]<0||v[3]>1)))throw Error(`Unsupported computed color: ${s}`);return [...v.slice(0,3),v[3]??1];};
  const composite=(front,back)=>front.slice(0,3).map((x,i)=>x*front[3]+back[i]*(1-front[3]));
  const css=getComputedStyle(el),layers=[];
  for(let node=el;node;node=node.parentElement??node.getRootNode()?.host??null){
    const s=getComputedStyle(node);
    if(s.backgroundImage!=='none'||Number(s.opacity)!==1||s.filter!=='none'||s.mixBlendMode!=='normal')throw Error('Complex text surface needs manual review');
    const color=rgba(s.backgroundColor);layers.push(color);
    if(color[3]===1)break;
  }
  if(layers.at(-1)?.[3]!==1)throw Error('No opaque computed background; manual review required');
  const background=layers.reverse().reduce((b,f)=>composite(f,b),[255,255,255]);
  return {foreground:composite(rgba(css.color),background),background,fontSize:parseFloat(css.fontSize),fontWeight:parseFloat(css.fontWeight)};
}
export function checkReflow(){
  const main=document.querySelector('main'),root=document.documentElement;
  return {
    width:innerWidth,
    documentScrollWidth:root.scrollWidth,
    mainWidth:main.clientWidth,
    mainScrollWidth:main.scrollWidth,
    controls:[...main.children].map(el=>{
      let target=el;
      if(el.localName==='eui-slider' && getComputedStyle(el).display==='contents'){
        target=el.querySelector(':scope > .sld[role="slider"]');
        if(!target)throw Error('Missing rendered Slider geometry');
      }
      const r=target.getBoundingClientRect();
      return {tag:el.localName,measuredTag:target.localName,left:r.left,right:r.right,width:r.width,clientWidth:target.clientWidth,scrollWidth:target.scrollWidth};
    })
  };
}
