import { validPublicationIdentity } from '../_shared/publication-policy.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

export const installationContractPath = 'scripts/metadata/installation.json';
const read = (root, path) => readFileSync(join(root,path),'utf8').replaceAll('\r\n','\n');
const json = (root,path) => JSON.parse(read(root,path));
const row = cells => `| ${cells.join(' | ')} |`;
const literal = value => `\`${String(value).replaceAll('|','\\|')}\``;
const sections = ['compatibility','migration'];
const marker = (name, end=false) => `<!-- eui:${name}:${end?'end':'start'} -->`;

// A source-only contract: generated guide tables are data, not a second API.
export function renderInstallationTables(pkg, contract) {
  const compatibility = [
    row(['Requirement','Declared package range','Consumer notes']),row(['---','---','---']),
    row(['Node.js',literal(pkg.engines.node),'Use a version also supported by your application toolchain.']),
    ...Object.entries(pkg.peerDependencies).sort(([a],[b])=>a.localeCompare(b)).map(([name,range])=>row([literal(name),literal(range),contract.peers[name]])),
  ].join('\n');
  const migration = [row(['Component(s)','Legacy API','Preferred API','Notes']),row(['---','---','---','---']),
    ...contract.migrations.map(m=>row([m.tags.map(literal).join(', '),m.from.map(literal).join(', '),m.to.map(literal).join(', '),m.note])),
  ].join('\n');
  return {compatibility,migration};
}
export function renderInstallationGuide(guide,tables) {
  for (const name of sections) {
    const start=marker(name), end=marker(name,true);
    if (guide.split(start).length!==2 || guide.split(end).length!==2 || guide.indexOf(start)>=guide.indexOf(end)) throw Error(`Invalid installation guide markers: ${name}`);
    guide=guide.slice(0,guide.indexOf(start)+start.length)+'\n'+tables[name]+'\n'+guide.slice(guide.indexOf(end));
  }
  return guide;
}
export function inspectInstallation(root,source,guide=read(root,'installation.md'),pkg=json(root,'package.json'),contract=json(root,installationContractPath)) {
  const differences=[];
  const check=(condition,message)=>{if(!condition) differences.push(message);};
  const components=new Map(source.map(c=>[c.tag,c]));
  check(contract.schema===1,'Unsupported installation contract schema');
  check(JSON.stringify(Object.keys(contract.peers).sort())===JSON.stringify(Object.keys(pkg.peerDependencies??{}).sort()),'Peer inventory differs');
  for(const name of Object.keys(contract.peers)) check(pkg.peerDependenciesMeta?.[name]?.optional===true,`Peer is not optional: ${name}`);
  check(validPublicationIdentity(pkg),'Invalid producer publication identity; review installation guidance');
  check(pkg.scripts?.prepack==='npm run build && npm run pack:check','Prepack build policy changed');
  try { check(renderInstallationGuide(guide,renderInstallationTables(pkg,contract))===guide,'Generated installation tables differ'); }
  catch(error) { differences.push(error.message); }
  const migrationKeys=new Set();
  for(const m of contract.migrations) {
    check(m.tags.length>0&&m.from.length>0&&m.to.length>0&&Boolean(m.note.trim()),'Incomplete migration row');
    for(const tag of m.tags) {
      const key=`${tag}:${m.kind}:${m.from.join(',')}`;
      check(!migrationKeys.has(key),`Duplicate migration: ${key}`); migrationKeys.add(key);
      const c=components.get(tag);
      const names=m.kind==='property'?c?.members.Prop.map(p=>p.name):m.kind==='event'?[...(c?.members.Event.map(e=>e.documentation.event)??[]),...(c?.customEvents??[])]:undefined;
      check(Boolean(names),`Unknown migration tag or kind: ${tag}/${m.kind}`);
      for(const name of [...m.from,...m.to]) check(names?.includes(name),`Unknown migration member: ${tag}.${name}`);
    }
  }
  const commands=[...new Set([...guide.matchAll(/\bnpm run ([\w:-]+)/g)].map(m=>m[1]))].sort();
  for(const command of commands) check(Object.hasOwn(pkg.scripts??{},command),`Unknown npm script: ${command}`);
  for(const command of contract.commands) check(commands.includes(command),`Missing documented command: ${command}`);
  // Package subpaths are intentionally finite here: validate explicit exports and
  // the two canonical individual aliases, rather than treating a wildcard as proof.
  const entries=[...new Set([...guide.matchAll(/(?:`|['"])(@ilecy\/ensemble-ui(?:\/[\w./-]+)?)(?=`|['"])/g)].map(m=>m[1]))].sort();
  for(const entry of entries) {
    const key=entry==='@ilecy/ensemble-ui'?'.':'.'+entry.slice('@ilecy/ensemble-ui'.length);
    const component=/^\.\/components\/(eui-[\w-]+)(\.js)?$/.exec(key);
    check(Object.hasOwn(pkg.exports??{},key)||(component&&components.has(component[1])&&Object.hasOwn(pkg.exports??{},component[2]?'./components/*.js':'./components/*')),`Unknown package entry: ${entry}`);
  }
  for(const entry of contract.entries) check(entries.includes(entry),`Missing documented entry: ${entry}`);
  const links=[...new Set([...guide.matchAll(/\]\(([^)]+)\)/g)].map(m=>m[1].split('#')[0]).filter(p=>p&&!/^[a-z]+:/i.test(p)))].sort();
  for(const path of links) {
    const normalized=posix.normalize(path);
    check(path===normalized&&!path.startsWith('/')&&!path.startsWith('../')&&existsSync(join(root,path)),`Missing or invalid guide link: ${path}`);
    check(pkg.files?.includes(path)||['readme.md','LICENSE'].includes(path),`Guide link not included in package: ${path}`);
  }
  for(const path of contract.references) check(links.includes(path),`Missing guide reference: ${path}`);
  return {available:true,peerRanges:Object.keys(pkg.peerDependencies??{}).length,nodeRange:pkg.engines?.node,entries:entries.length,commands:commands.length,migrationRows:contract.migrations.length,links:links.length,linkedFiles:links,passed:differences.length===0,differences};
}
