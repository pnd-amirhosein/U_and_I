import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');
export const examplePath = 'scripts/metadata/examples.json';
export const exampleGuidePath = 'docs/FRAMEWORK-USAGE-REFERENCE.md';
export const frameworks = ['native', 'react', 'angular', 'vue'];
const wrapper = tag => tag.split('-').map(x => x[0].toUpperCase()+x.slice(1)).join('');
const isEui = tag => tag.startsWith('eui-');
const htmlTags = new Set(['div','p','span','a']);
const attrsAllowed = new Set(['slot','class','href','aria-hidden']);
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const keys = (x, allowed) => object(x) && Object.keys(x).every(k => allowed.includes(k));
const quote = JSON.stringify;
const html = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cap = s => s[0].toUpperCase()+s.slice(1);
function parseCode(code, file='example.ts') {
  const ast = ts.createSourceFile(file,code,ts.ScriptTarget.Latest,true);
  if (ast.parseDiagnostics.length) throw Error(`Invalid example syntax: ${ts.flattenDiagnosticMessageText(ast.parseDiagnostics[0].messageText,' ')}`);
  return ast;
}
function expression(value) {
  if (!nonempty(value) || /[\r\n]/.test(value)) throw Error('Expected single-line TypeScript expression');
  const ast = parseCode(`const example = (${value});`);
  if (ast.statements.length !== 1 || !ts.isVariableStatement(ast.statements[0]) || ast.statements[0].declarationList.declarations.length !== 1) throw Error('Expected a single example expression');
}
/** Validate against source AST inventory, not compiled wrappers or browser behavior. */
export function validateRecipes(recipes, catalog, source) {
  if (!object(recipes)) throw Error('Invalid example recipe map');
  const primary = Object.keys(catalog).filter(tag=>catalog[tag].role==='primary');
  const missing = primary.filter(tag=>!Object.hasOwn(recipes,tag));
  const extra = Object.keys(recipes).filter(tag=>!primary.includes(tag));
  if (missing.length || extra.length) throw Error(`Example coverage: missing [${missing}]; extra [${extra}]`);
  const byTag = new Map(source.map(c=>[c.tag,c]));
  function visit(node,parent) {
    if (!keys(node,['tag','props','attrs','text','children']) || !nonempty(node.tag) || (!byTag.has(node.tag)&&!htmlTags.has(node.tag))) throw Error('Unknown example element');
    const component = byTag.get(node.tag);
    if (component && catalog[node.tag]?.role !== 'primary') throw Error(`Supporting component in example: ${node.tag}`);
    if (node.props !== undefined && !object(node.props)) throw Error('Invalid example properties');
    for (const [name,value] of Object.entries(node.props??{})) {
      if (!component?.members.Prop.some(p=>p.name===name)) throw Error(`Unknown example property: ${node.tag}.${name}`);
      expression(value);
    }
    if (node.attrs !== undefined && (!keys(node.attrs,[...attrsAllowed]) || Object.values(node.attrs).some(v=>!nonempty(v)))) throw Error('Invalid example attributes');
    if (node.attrs?.['aria-hidden'] && !['true','false'].includes(node.attrs['aria-hidden'])) throw Error('Invalid aria-hidden value');
    if (node.attrs?.href && !/^#[\w-]+$/.test(node.attrs.href)) throw Error('Example link must be a local fragment');
    if (node.text !== undefined && (!nonempty(node.text) || /[{}<>]/.test(node.text))) throw Error('Invalid example text');
    if (node.children !== undefined && !Array.isArray(node.children)) throw Error('Invalid example children');
    if (node.text && node.children?.length) throw Error('Mixed example content is unsupported');
    if (parent) {
      const parentComponent = byTag.get(parent.tag);
      if (parentComponent && !parentComponent.slotDocumentation.some(s=>s.name===(node.attrs?.slot??''))) throw Error(`Unknown example slot: ${parent.tag}.${node.attrs?.slot??'(default)'}`);
      if (!parentComponent && node.attrs?.slot) throw Error('Named slots must be direct component children');
    } else if (node.attrs?.slot) throw Error('Root example cannot have a slot');
    if (component && node.text && !component.slotDocumentation.some(s=>s.name==='')) throw Error(`Missing default slot: ${node.tag}`);
    for (const child of node.children??[]) visit(child,node);
  }
  for (const tag of primary) {
    const r=recipes[tag];
    if (!keys(r,['title','notes','node','event']) || !nonempty(r.title) || !nonempty(r.notes) || r.node?.tag!==tag) throw Error(`Invalid example recipe: ${tag}`);
    visit(r.node);
    const e=r.event;
    if (e!==undefined) {
      if (!keys(e,['name','action','prop']) || !['log','accept','close'].includes(e.action)) throw Error(`Invalid example event: ${tag}`);
      const event=byTag.get(tag).members.Event.find(x=>x.documentation.event===e.name);
      if (!event && !(tag==='eui-button'&&e.name==='click')) throw Error(`Unknown example event: ${tag}.${e.name}`);
      if (e.action==='log' ? e.prop!==undefined : (!Object.hasOwn(r.node.props??{},e.prop)||!event)) throw Error(`Invalid example event update: ${tag}`);
      if (e.action==='accept' && (e.name!=='valueChange'||e.prop!=='value')) throw Error('Only canonical value acceptance is supported');
      if (e.action==='close' && (tag!=='eui-snackbar'||e.name!=='dismissing'||e.prop!=='open')) throw Error('Invalid dismissal update');
    }
  }
  return recipes;
}
export function readRecipes(root,catalog,source) {
  return validateRecipes(JSON.parse(readFileSync(join(root,examplePath),'utf8')),catalog,source);
}
function nodesOf(node) { return [node,...(node.children??[]).flatMap(nodesOf)]; }
function renderRecipe(recipe,framework) {
  const {node,event}=recipe, nodes=nodesOf(node), tags=[...new Set(nodes.filter(n=>isEui(n.tag)).map(n=>n.tag))];
  const names=tags.map(wrapper), controlled=event&&event.action!=='log';
  const typeImport="import type { Components } from 'ensemble-ui/components';";
  const cssImport="import 'ensemble-ui/styles.css';";
  const exprNeedsTypes=nodes.some(n=>Object.values(n.props??{}).some(v=>v.includes('Components.')));
  const typeOf=(n,p)=>`Components.${wrapper(n.tag)}[${quote(p)}]`;
  if(framework==='native') {
    const lines=["import { defineCustomElements } from 'ensemble-ui/loader';",typeImport,cssImport,'','await defineCustomElements(window);',...tags.map(t=>`await customElements.whenDefined(${quote(t)});`),''];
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
    if(!exprNeedsTypes) lines[1]="import type {} from 'ensemble-ui/components';";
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
  const imports=`import { ${names.join(', ')} } from 'ensemble-ui/${framework}';`;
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
export function buildExamples(recipes,catalog) {
  return Object.fromEntries(Object.keys(catalog).map(tag=>[tag,catalog[tag].role==='primary'?frameworks.map(framework=>{
    const code=renderRecipe(recipes[tag],framework);
    // Vue SFC script is TypeScript; template syntax requires the consumer compiler.
    parseCode(framework==='vue'?code.slice(code.indexOf('>')+1,code.indexOf('</script>')):code,framework==='react'?'example.tsx':'example.ts');
    return {framework,title:recipes[tag].title,description:recipes[tag].notes,code};
  }):[]]));
}
export function renderExampleGuide(examples, intro) {
  const labels={native:'Native Web Components (TypeScript)',react:'React (TSX)',angular:'Angular (standalone)',vue:'Vue (SFC)'};
  const languages={native:'ts',react:'tsx',angular:'ts',vue:'vue'};
  return `${intro.trimEnd()}\n\n## Component examples\n\n`+Object.entries(examples).filter(([,rows])=>rows.length).map(([tag,rows])=>`### ${tag}\n\n${rows[0].title}. ${rows[0].description}\n\n`+rows.map(row=>`#### ${labels[row.framework]}\n\n\`\`\`${languages[row.framework]}\n${row.code}\n\`\`\``).join('\n\n')).join('\n\n')+'\n';
}
export const exampleIntroPath='scripts/metadata/example-guide-intro.md';
export function compareExampleReference(root,catalog,source,manifest) {
  const recipes=readRecipes(root,catalog,source), expected=buildExamples(recipes,catalog);
  const differences=Object.keys(expected).filter(tag=>JSON.stringify(manifest?.components?.[tag]?.examples)!==JSON.stringify(expected[tag]));
  const guideMatches=existsSync(join(root,exampleGuidePath))&&readFileSync(join(root,exampleGuidePath),'utf8').replaceAll('\r\n','\n')===renderExampleGuide(expected,readFileSync(join(root,exampleIntroPath),'utf8').replaceAll('\r\n','\n'));
  const primary=Object.values(expected).filter(x=>x.length).length;
  return {primary,supporting:Object.keys(expected).length-primary,total:primary*frameworks.length,frameworks:Object.fromEntries(frameworks.map(f=>[f,primary])),differences,guideMatches,passed:!differences.length&&guideMatches};
}
