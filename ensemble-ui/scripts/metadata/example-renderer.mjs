const wrapper = tag => tag.split('-').map(x => x[0].toUpperCase()+x.slice(1)).join('');
const isEui = tag => tag.startsWith('eui-');
const quote = JSON.stringify;
const html = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('{','&#123;').replaceAll('}','&#125;').replaceAll('`','&#96;');
const cap = s => s[0].toUpperCase()+s.slice(1);
function nodesOf(node) { return [node,...(node.children??[]).flatMap(nodesOf)]; }
export function renderRecipe(recipe,framework) {
  const {node,event}=recipe, nodes=nodesOf(node), tags=[...new Set(nodes.filter(n=>isEui(n.tag)).map(n=>n.tag))];
  const names=tags.map(wrapper), controlled=event&&event.action!=='log';
  const typeImport="import type { Components } from '@ilecy/ensemble-ui/components';";
  const cssImport="import '@ilecy/ensemble-ui/styles.css';";
  const exprNeedsTypes=nodes.some(n=>Object.values(n.props??{}).some(v=>v.includes('Components.')));
  const typeOf=(n,p)=>`Components.${wrapper(n.tag)}[${quote(p)}]`;
  if(framework==='native') {
    const lines=["import { defineCustomElements } from '@ilecy/ensemble-ui/loader';",typeImport,cssImport,'','await defineCustomElements(window);',...tags.map(t=>`await customElements.whenDefined(${quote(t)});`),''];
    nodes.forEach((n,i)=>{
      const v=i===0?'element':`child${i}`;
      lines.push(`const ${v} = document.createElement(${quote(n.tag)});`);
      for(const [p,x] of Object.entries(n.props??{})) lines.push(`${v}.${p} = ${x};`);
      for(const [p,x] of Object.entries(n.attrs??{})) lines.push(`${v}.setAttribute(${quote(p)}, ${quote(x)});`);
      if(n.text) lines.push(`${v}.textContent = ${quote(n.text)};`);
    });
    const variable=n=>n===node?'element':`child${nodes.indexOf(n)}`;
    for(const n of [...nodes].reverse()) if(n.children?.length) lines.push(`${variable(n)}.append(${n.children.map(variable).join(', ')});`);
    if(event) lines.push(`element.addEventListener(${quote(event.name)}, ${event.action==='close'?'()':'event'} => ${event.action==='accept'?`{ element.${event.prop} = event.detail; }`:event.action==='close'?`{ element.${event.prop} = false; }`:`console.log(${event.name==='click'?'event':'event.detail'})`});`);
    lines.push('document.body.append(element);');
    // Referencing Components is only needed for enum-typed expressions; an empty type import loads global element declarations otherwise.
    if(!exprNeedsTypes) lines[1]="import type {} from '@ilecy/ensemble-ui/components';";
    return lines.join('\n');
  }
  const fields=[];
  function field(n,p,x) {
    const variable=`${p}${nodes.indexOf(n)||''}`;
    const mutable=n===node&&controlled&&p===event.prop;
    fields.push({variable,type:typeOf(n,p),value:x,mutable});
    return variable;
  }
  const markup=(n,depth=0)=>{
    const indent='  '.repeat(depth), name=framework==='angular'?n.tag:isEui(n.tag)?wrapper(n.tag):n.tag;
    const attributes=[];
    for(const [p,x] of Object.entries(n.props??{})) {
      const variable=field(n,p,x);
      attributes.push(framework==='react'?`${p}={${variable}}`:framework==='angular'?`[${p}]="${variable}"`:`:${p}="${variable}"`);
    }
    for(const [p,x] of Object.entries(n.attrs??{})) attributes.push(`${p==='class'&&framework==='react'?'className':p}="${html(x)}"`);
    if(n===node&&event) attributes.push(framework==='react'?`on${cap(event.name)}={handleEvent}`:framework==='angular'?`(${event.name})="handleEvent($event)"`:`@${event.name}="handleEvent"`);
    const inline=`${indent}<${name}${attributes.length?' '+attributes.join(' '):''}`;
    const start=inline.length<=100?inline:`${indent}<${name}\n${attributes.map(a=>indent+'  '+a).join('\n')}\n${indent}`;
    if(n.children?.length) return `${start}>\n${n.children.map(c=>markup(c,depth+1)).join('\n')}\n${indent}</${name}>`;
    if(n.text) return `${start}>${html(n.text)}</${name}>`;
    return isEui(n.tag)&&framework!=='angular'?`${start} />`:`${start}></${name}>`;
  };
  const template=markup(node);
  const variable=controlled?fields.find(f=>f.mutable)?.variable:undefined;
  const handlerBody=(mode)=>{
    if(event.action==='log') return `console.log(${event.name==='click'?'event':'(event as CustomEvent<unknown>).detail'});`;
    const target=fields.find(f=>f.mutable);
    const value=event.action==='close'?'false':`(event as CustomEvent<${target.type}>).detail`;
    return mode==='react'?`set${cap(variable)}(${value});`:mode==='angular'?`this.${variable} = ${value};`:`${variable}.value = ${value};`;
  };
  const imports=`import { ${names.join(', ')} } from '@ilecy/ensemble-ui/${framework}';`;
  if(framework==='react') {
    const lines=[...(controlled?["import { useState } from 'react';"]:[]),imports,...(fields.length?[typeImport]:[]),cssImport,'','export function Example() {'];
    for(const f of fields) lines.push(f.mutable?`  const [${f.variable}, set${cap(f.variable)}] = useState<${f.type}>(${f.value});`:`  const ${f.variable}: ${f.type} = ${f.value};`);
    if(event?.name==='click') lines.unshift("import type { MouseEvent } from 'react';");
    if(event) lines.push(`  const handleEvent = (${event.action==='close'?'':`event: ${event.name==='click'?'MouseEvent':'Event'}`}) => { ${handlerBody('react')} };`);
    return [...lines,'  return (',...template.split('\n').map(l=>'    '+l),'  );','}'].join('\n');
  }
  if(framework==='angular') return ["import { Component } from '@angular/core';",imports,...(fields.length?[typeImport]:[]),'','@Component({','  standalone: true,','  selector: "app-example",',`  imports: [${names.join(', ')}],`,'  template: `',...template.split('\n').map(l=>'    '+l),'  `,','})','export class ExampleComponent {',...fields.map(f=>`  ${f.mutable?'':'readonly '}${f.variable}: ${f.type} = ${f.value};`),...(event?[`  handleEvent(${event.action==='close'?'_event':'event'}: Event) { ${handlerBody('angular')} }`]:[]),'}'].join('\n');
  return ['<script setup lang="ts">',...(controlled?["import { shallowRef } from 'vue';"]:[]),imports,...(fields.length?[typeImport]:[]),cssImport,'',...fields.map(f=>f.mutable?`const ${f.variable} = shallowRef<${f.type}>(${f.value});`:`const ${f.variable}: ${f.type} = ${f.value};`),...(event?[`function handleEvent(${event.action==='close'?'':'event: Event'}) { ${handlerBody('vue')} }`]:[]),'</script>','','<template>',...template.split('\n').map(l=>'  '+l),'</template>'].join('\n');
}
