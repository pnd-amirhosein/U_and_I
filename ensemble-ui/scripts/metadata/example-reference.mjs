import { renderRecipe } from './example-renderer.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');
export const examplePath = 'scripts/metadata/examples.json';
export const exampleGuidePath = 'docs/FRAMEWORK-USAGE-REFERENCE.md';
export const frameworks = ['native', 'react', 'angular', 'vue'];
const htmlTags = new Set(['div','p','span','a']);
const attrsAllowed = new Set(['slot','class','href','aria-hidden']);
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const keys = (x, allowed) => object(x) && Object.keys(x).every(k => allowed.includes(k));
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
