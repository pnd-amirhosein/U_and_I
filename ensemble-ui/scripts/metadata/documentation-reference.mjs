import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildTypeCatalog } from './type-reference.mjs';
import { readRecipes } from './example-reference.mjs';
import { controlDescriptors, textNodes } from '../playground/policy.mjs';
export const documentationGuidePath = 'docs/METADATA-CONSUMER.md';
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

/** Data only. Authored expressions are source snippets, not executable inputs. */
export function buildDocumentationMetadata(root,source,catalog,manifest) {
  const recipes=readRecipes(root,catalog,source);
  const descriptions=source.filter(c=>!c.description||c.description!==catalog[c.tag].description).map(c=>c.tag);
  if(descriptions.length) throw Error(`Component description parity: ${descriptions.join(', ')}`);
  const typeCatalog=buildTypeCatalog(root,source);
  const interactive=Object.fromEntries(Object.keys(recipes).sort().map(tag=>[tag,{
    recipe:recipes[tag],
    controls:controlDescriptors(tag,manifest.components[tag]).map(({name,kind,choices})=>({name,kind,...(choices?{choices}:{})})),
    slotTextPaths:textNodes(recipes[tag].node).map(({path,slot})=>({path,slot})),
  }]));
  return {packageVersion:JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version,typeCatalog,interactive};
}
const links=[['Installation and migration','../installation.md'],['Properties and defaults','PROPERTY-REFERENCE.md'],['Events and methods','EVENT-METHOD-REFERENCE.md'],['Slots and composition','SLOT-COMPOSITION-REFERENCE.md'],['Tokens and styling','TOKEN-STYLE-REFERENCE.md'],['Framework examples','FRAMEWORK-USAGE-REFERENCE.md'],['Experimental playground','INTERACTIVE-PLAYGROUND.md']];
export function renderDocumentationGuide(manifest) {
  const components=Object.entries(manifest.components).sort(([a],[b])=>a<b?-1:a>b?1:0);
  return `# Metadata consumer contract\n\nEnsemble UI ${manifest.packageVersion} · manifest schema ${manifest.schemaVersion}. Generated; do not edit.\n\nImport JSON from \`@ilecy/ensemble-ui/metadata/manifest.json\` and public TypeScript interfaces from \`@ilecy/ensemble-ui/metadata\` (type-only). No Stencil source tree or framework runtime is needed to read the metadata.\n\n## Contract\n\n- \`components\` is the canonical registration catalog, including discovery, declared properties, source default expressions, events, methods, slots, tokens, styles and framework snippets. Supporting registrations are not independent showcase pages.\n- \`packageVersion\` identifies the package that generated the metadata. Schema 1 fields remain backward-compatible; new optional fields first appear in 0.0.98. Consumers should check the schema and feature-detect optional fields.\n- \`typeCatalog\` is keyed by \`prop.documentation.declaredType\`. Resolve \`reference.name\` using that same catalog. Arrays, unions, literal values, object fields, enums and records describe source structure. Optional fields are not equivalent to nullable fields. Recursive references must be traversed with a depth limit. Native and native-indexed types, any/unknown, and function signatures are not JSON validators or editable value contracts. Enum members retain both name and value; TypeScript enum assignments may require the exported enum type.\n- \`interactive\` contains one authored recipe per primary component, curated controls and paths to editable slot text. A slot text path is an array of child indices from the recipe root; an empty path identifies the root itself and the slot label \`default\` denotes unnamed content. Each recipe uses the same source as the four existing framework examples. Property expressions are TypeScript source strings, **not executable data**. Do not evaluate them in a browser or accept arbitrary user code. A future consumer should supply reviewed factories/adapters, validate values, and implement controlled ownership and event actions explicitly.\n- Control kinds and choices are sample-editor hints, not exhaustive accepted domains, validation rules or a promise of browser runtime behavior. JSON edits depend on the authored sample shape; a recipe may contain Date objects or callbacks. No UI, server, framework dependency or LAB-specific architecture is shipped by this contract.\n- Defaults are declaration text, not evaluated runtime values; explicit event declarations are not an exhaustive native/bubbling event list. Use framework declarations and runtime contracts when implementing a real consumer.\n\n## Component index\n\n| Component | Role | Description | Props | Events | Methods | Slots | Example controls |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n`+components.map(([tag,c])=>`| \`${tag}\` | ${c.discovery.role} | ${c.discovery.description.replaceAll('|','\\|')} | ${c.props.length} | ${c.events.length} | ${c.methods.length} | ${c.slots.length} | ${manifest.interactive[tag]?.controls.length??0} |`).join('\n')+`\n\n## Further reference\n\n`+links.map(([label,path])=>`- [${label}](${path})`).join('\n')+`\n\n## Maintainer workflow\n\nRun \`npm run generate:docs\` to regenerate the manifest, example guide, installation tables and this index. Run \`npm run verify:metadata\` for read-only source parity and generated-guide checks. A fresh \`npm run build\` is still required to regenerate compiled Stencil documentation, wrappers and runtime artifacts. Static metadata verification is not browser or hydration certification. Historical reference guides contain authored behavioral explanations and are not rewritten by the generator.\n`;
}
export function compareDocumentationReference(root,source,catalog,manifest) {
  const differences=[];
  try {
    const expected=buildDocumentationMetadata(root,source,catalog,manifest);
    for(const key of Object.keys(expected)) if(!same(manifest?.[key],expected[key])) differences.push(key);
    const guideMatches=existsSync(join(root,documentationGuidePath))&&readFileSync(join(root,documentationGuidePath),'utf8').replaceAll('\r\n','\n')===renderDocumentationGuide({...manifest,...expected});
    if(!guideMatches) differences.push(documentationGuidePath);
    const linkedFiles=links.map(([,p])=>p.startsWith('../')?p.slice(3):`docs/${p}`);
    for(const file of linkedFiles) if(!existsSync(join(root,file))) differences.push(file);
    const rows=Object.values(expected.interactive);
    return {available:true,components:source.length,documentedComponents:source.filter(c=>c.documented).length,propertyTypes:source.reduce((n,c)=>n+c.members.Prop.length,0),typeCatalogEntries:Object.keys(expected.typeCatalog).length,recipes:rows.length,controls:rows.reduce((n,r)=>n+r.controls.length,0),slotTextTargets:rows.reduce((n,r)=>n+r.slotTextPaths.length,0),guideMatches,linkedFiles,differences,passed:!differences.length};
  } catch(error) {return {available:Boolean(manifest),passed:false,differences:[error.message]};}
}
