import { compareDocumentationReference } from './documentation-reference.mjs';
import { inspectInstallation, installationContractPath } from './installation-reference.mjs';
import { comparePlayground } from '../playground/catalog.mjs';
import { compareExampleReference, examplePath } from './example-reference.mjs';
import { compareTokenReference, tokenSourcePath } from './token-reference.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { inspectComponents } from '../_shared/api-contracts.mjs';
import { readCatalog, compareDiscovery } from './catalog.mjs';
import { propertyDocumentation, comparePropertyDocumentation } from './property-docs.mjs';

import { slotDocumentation, compareSlotDocumentation } from './slot-docs.mjs';
import { eventDocumentation, methodDocumentation, compareMemberDocumentation } from './member-docs.mjs';

const ts = createRequire(import.meta.url)('typescript');
const sorted = values => [...new Set(values)].sort();
const difference = (a, b) => a.filter(value => !b.includes(value));
const portable = path => path.replaceAll('\\', '/');
const read = file => readFileSync(file, 'utf8');
const parse = (file, text) => {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (source.parseDiagnostics.length) throw Error(`Cannot parse ${file}`);
  return source;
};
const docs = node => (node.jsDoc ?? []).some(doc => Boolean(ts.getTextOfJSDocComment(doc.comment)?.trim()));
const decorate = (node, kind) => (ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [])
  .some(d => ts.isCallExpression(d.expression) && d.expression.expression.getText() === kind);

// Deliberately recognize the two supported generator patterns. Do not silently
// approximate an unfamiliar glob and report false discovery coverage.
export function generatorMatches(file, pattern) {
  if (pattern === 'src/components/*/*.tsx') return /^src\/components\/[^/]+\/[^/]+\.tsx$/.test(file);
  if (pattern === 'src/components/**/*.tsx') return /^src\/components\/(?:[^/]+\/)*[^/]+\.tsx$/.test(file);
  throw Error(`Unrecognized metadata componentsGlob: ${pattern}`);
}

export function inspectDocumentationSource(file, text) {
  const contracts = inspectComponents(file, text);
  const ast = parse(file, text);
  const classes = ast.statements.filter(node => ts.isClassDeclaration(node) && decorate(node, 'Component'));
  return contracts.map(([tag, api], index) => {
    const cls = classes[index];
    const members = {};
    for (const kind of ['Prop', 'Event', 'Method']) {
      members[kind] = cls.members.filter(node => decorate(node, kind)).map(node => ({
        name: node.name.getText(ast), documented: docs(node),
        ...(kind === 'Prop' ? { documentation: propertyDocumentation(node, ast), type: node.type?.getText(ast) ?? null,
          defaultExpression: node.initializer?.getText(ast) ?? null, optional: Boolean(node.questionToken) } : { documentation: kind === 'Event' ? eventDocumentation(node, ast) : methodDocumentation(node, ast) }),
      })).sort((a, b) => a.name.localeCompare(b.name));
    }
    return { tag, sourceFile: file, documented: docs(cls), description: (cls.jsDoc ?? []).map(doc => ts.getTextOfJSDocComment(doc.comment)?.trim()).filter(Boolean).join('\n\n').replaceAll('\r\n', '\n'), members, slots: api.slots, slotDocumentation: slotDocumentation(cls, ast), customEvents: api.customEvents };
  });
}

function indexUnique(rows, key, label) {
  const map = new Map();
  for (const row of rows) {
    const value = row[key];
    if (typeof value !== 'string' || map.has(value)) throw Error(`Invalid or duplicate ${label}: ${value}`);
    map.set(value, row);
  }
  return map;
}

export function compareArtifact(source, rows, kind) {
  const indexed = indexUnique(rows, 'tag', kind);
  const sourceTags = source.map(c => c.tag);
  const components = [];
  for (const component of source) {
    const actual = indexed.get(component.tag);
    if (!actual) continue;
    const comparison = { tag: component.tag, members: {} };
    for (const [memberKind, key, nameKey] of [['Prop','props','name'], ['Event','events','event'], ['Method','methods','name']]) {
      if (kind === 'manifest' && key !== 'props') continue;
      if (!Array.isArray(actual[key])) throw Error(`Invalid ${kind} ${component.tag}.${key}`);
      const entries = indexUnique(actual[key], nameKey, `${kind} ${component.tag}.${key}`);
      const expected = component.members[memberKind].map(m => m.name);
      const names = [...entries.keys()];
      comparison.members[key] = { missing: difference(expected, names), extra: difference(names, expected).sort() };
      if (kind === 'manifest') {
        comparison.members[key].defaultExpressionDifferences = component.members.Prop.filter(m => entries.has(m.name) &&
          (entries.get(m.name).defaultValue ?? null)?.replaceAll('\r\n', '\n') !== m.defaultExpression?.replaceAll('\r\n', '\n')).map(m => m.name);
        comparison.members[key].optionalDifferences = component.members.Prop.filter(m => entries.has(m.name) && entries.get(m.name).optional !== m.optional).map(m => m.name);
      } else {
        comparison.members[key].undocumented = names.filter(name => !entries.get(name).docs?.trim()).sort();
      }
    }
    if (kind === 'stencil') {
      const slots = actual.slots ?? [];
      const names = slots.map(s => s.name || '(default)');
      comparison.slots = { missing: difference(component.slots, names), extra: difference(names, component.slots), undocumented: slots.filter(s => !s.docs?.trim()).map(s => s.name || '(default)') };
      comparison.documented = Boolean(actual.docs?.trim());
      comparison.usageExamples = Object.keys(actual.usage ?? {}).length;
    }
    components.push(comparison);
  }
  return { available: true, freshnessVerified: false, count: indexed.size,
    missing: difference(sourceTags, [...indexed.keys()]), extra: difference([...indexed.keys()], sourceTags).sort(), components };
}

function artifact(root, path, source, kind) {
  if (!existsSync(join(root, path))) return { available: false, path, freshnessVerified: false };
  const data = JSON.parse(read(join(root, path)));
  if (kind === 'manifest' && data.schemaVersion !== 1) throw Error('Unsupported metadata manifest schema');
  const rows = kind === 'manifest' ? Object.entries(data.components).map(([tag, c]) => ({ ...c, tag })) : data.components;
  return { path, ...compareArtifact(source, rows, kind) };
}

export function inspectReadme(text, tags) {
  const heading = text.match(/^#\s+([^\r\n]+)$/m)?.[1]?.trim() ?? null;
  const intro = text.split('<!-- Auto Generated Below -->')[0];
  return { heading, headingMatches: tags.includes(heading),
    manualText: Boolean(intro.replace(/^#.*$/gm, '').trim()), shared: tags.length > 1, tags };
}

// Source occurrence inventory, not a framework template parser. Ignore HTML
// comments and JSX block comments; a mention is not a verified usage example.
export function exampleTags(text, tags) {
  const names = new Map(tags.flatMap(tag => [[tag, tag], [tag.split('-').map(part => part[0].toUpperCase()+part.slice(1)).join(''), tag]]));
  return sorted([...text.replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, '').matchAll(/<([A-Za-z][\w-]*)(?=[\s/>])/g)].map(m => names.get(m[1])).filter(Boolean));
}

const apps = [
  ['ensemble-angular-web','src/app','src/app/app.routes.ts','angular'],
  ['ensemble-angular','src/app','src/app/app.routes.ts','angular'],
  ['ensemble-react','src/pages','src/App.tsx','react'],
  ['ensemble-vue','src/pages','src/main.ts','vue'],
];
export function routePaths(text, kind) {
  const pattern = kind === 'react' ? /<Route\s+path=["']([^"']+)["']/g : kind === 'vue' ? /["'](\/[^"']+)["']\s*:\s*\w+/g : /\bpath:\s*["']([^"']+)["']/g;
  return sorted([...text.matchAll(pattern)].map(m => '/'+m[1].replace(/^\//,'')));
}
function showcase(root, [name, dir, routeFile, kind], tags) {
  const base = join(root, '..', name);
  if (!existsSync(join(base, routeFile))) return { name, available: false };
  const routes = routePaths(read(join(base, routeFile)), kind);
  const navigationFile = kind === 'angular' ? 'src/app/app.ts' : 'src/docs.ts';
  const navigationText = read(join(base, navigationFile));
  const navPattern = kind === 'angular' ? /navigateByUrl\(["']([^"']+)["']\)/g : /\bpath:\s*["']([^"']+)["']/g;
  const navigation = sorted([...navigationText.matchAll(navPattern)].map(m => '/'+m[1].replace(/^\//,'')));
  const pages = readdirSync(join(base, dir)).filter(file => kind === 'angular' ? file.endsWith('.component.ts') : kind === 'react' ? file.endsWith('.tsx') : file.endsWith('.vue') && file !== 'DocPlaceholderPage.vue').sort().map(file => {
    const path = `${dir}/${file}`;
    return { path, tags: exampleTags(read(join(base,path)),tags) };
  });
  const covered = sorted(pages.flatMap(p => p.tags));
  return { name, available: true, routes, navigation, routesWithoutNavigation: difference(routes,navigation), navigationWithoutRoutes: difference(navigation,routes), pages, covered, unmentioned: difference(tags,covered) };
}

export function sourceComponents(root) {
  const files = readdirSync(join(root,'src/components'),{recursive:true}).filter(f => f.endsWith('.tsx')).map(f => `src/components/${portable(f)}`).sort();
  const components = files.flatMap(file => inspectDocumentationSource(file, read(join(root,file)))).sort((a,b)=>a.tag.localeCompare(b.tag));
  indexUnique(components,'tag','source tag');
  return components;
}

export function auditDocumentation(root) {
  const components = sourceComponents(root);
  const config = parse('config.ts',read(join(root,'scripts/metadata/config.ts')));
  let pattern;
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.getText(config) === 'componentsGlob' && ts.isStringLiteralLike(node.initializer)) pattern = node.initializer.text;
    ts.forEachChild(node,visit);
  }
  visit(config);
  const tags = components.map(c=>c.tag);
  const grouped = new Map();
  for (const c of components) {
    const path = portable(join(dirname(c.sourceFile),'readme.md'));
    if (!grouped.has(path)) grouped.set(path,[]);
    grouped.get(path).push(c.tag);
  }
  const readmes = [...grouped].sort(([a],[b])=>a.localeCompare(b)).map(([path,tags])=>({path, available:existsSync(join(root,path)), ...(existsSync(join(root,path)) ? inspectReadme(read(join(root,path)),tags) : {tags})}));
  const source = { components:components.length, documentedComponents:components.filter(c=>c.documented).length, slots:components.reduce((n,c)=>n+c.slots.length,0), customEvents:components.reduce((n,c)=>n+c.customEvents.length,0), members:{} };
  for (const kind of ['Prop','Event','Method']) {
    const members=components.flatMap(c=>c.members[kind]);
    source.members[kind]={total:members.length, documented:members.filter(m=>m.documented).length, ...(kind==='Prop'?{withoutTypeAnnotation:members.filter(m=>m.type===null).length,withoutInitializer:members.filter(m=>m.defaultExpression===null).length}:{})};
  }
  const discovery = existsSync(join(root, 'scripts/metadata/catalog.json')) ? (() => {
    const catalog = readCatalog(root, tags);
    const entries = Object.values(catalog);
    const manifestPath = join(root, 'dist/metadata/manifest.json');
    const available = existsSync(manifestPath);
    return { catalogCount: entries.length, primary: entries.filter(c => c.role === 'primary').length,
      supporting: entries.filter(c => c.role === 'supporting').length,
      categories: Object.fromEntries([...new Set(entries.map(c => c.category))].sort().map(category => [category, entries.filter(c => c.category === category).length])),
      manifest: available ? { available, ...compareDiscovery(catalog, JSON.parse(read(manifestPath)).components) } : { available } };
  })() : undefined;
  const manifestPath = join(root, 'dist/metadata/manifest.json');
  const propertyReference = { available: existsSync(manifestPath), ...comparePropertyDocumentation(components,
    existsSync(manifestPath) ? JSON.parse(read(manifestPath)).components : {}) };
  const memberReference = { available: existsSync(manifestPath), ...compareMemberDocumentation(components,
    existsSync(manifestPath) ? JSON.parse(read(manifestPath)).components : {}) };
  const slotReference = { available: existsSync(manifestPath), ...compareSlotDocumentation(components,
    existsSync(manifestPath) ? JSON.parse(read(manifestPath)).components : {}) };
  const tokenReference = existsSync(join(root, tokenSourcePath))
    ? { available: existsSync(manifestPath), ...compareTokenReference(root, components, existsSync(manifestPath) ? JSON.parse(read(manifestPath)) : undefined) }
    : { available: false, passed: false };
  const exampleReference = existsSync(join(root, examplePath))
    ? { available: existsSync(manifestPath), ...compareExampleReference(root, readCatalog(root, tags), components, existsSync(manifestPath) ? JSON.parse(read(manifestPath)) : undefined) }
    : { available: false, passed: false };
  const playgroundReference = existsSync(join(root,'scripts/playground/policy.mjs')) ? comparePlayground(root,components,existsSync(manifestPath)?JSON.parse(read(manifestPath)):undefined) : undefined;
  const installationReference = existsSync(join(root,installationContractPath)) ? inspectInstallation(root,components) : undefined;
  const documentationReference = existsSync(join(root,'scripts/metadata/documentation-reference.mjs')) ? compareDocumentationReference(root,components,readCatalog(root,tags),existsSync(manifestPath)?JSON.parse(read(manifestPath)):undefined) : undefined;
  return {schema:1,...(documentationReference?{documentationReference}:{}),propertyReference,memberReference,slotReference,tokenReference,exampleReference,...(playgroundReference?{playgroundReference}:{}),...(installationReference?{installationReference}:{}),sourceVersion:JSON.parse(read(join(root,'package.json'))).version,freshnessVerified:false,
    method:'Read-only source AST, literal showcase occurrence inventory and playground recipe transpilation / installation guide and documentation/type/recipe parity when available; existing generated artifacts only. Not a template compiler, type checker, runtime or documentation quality certification.',
    source, ...(discovery ? { discovery } : {}), generator:{pattern, included:components.filter(c=>generatorMatches(c.sourceFile,pattern)).map(c=>c.tag), omitted:components.filter(c=>!generatorMatches(c.sourceFile,pattern)).map(c=>c.tag)},
    artifacts:{manifest:artifact(root,'dist/metadata/manifest.json',components,'manifest'),stencil:artifact(root,'dist/components.json',components,'stencil')},readmes,showcases:apps.map(app=>showcase(root,app,tags)),components};
}
