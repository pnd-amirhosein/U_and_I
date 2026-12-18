import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { withoutComments, readSemanticTokens, readComponentTokens } from './audit-tokens.mjs';

const require = createRequire(import.meta.url);
const postcss = require('postcss');
const ts = require('typescript');
const rootPath = fileURLToPath(new URL('../../', import.meta.url));
const slash = path => path.replaceAll('\\', '/');
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
}).sort();
const line = node => node.source.start.line;
const keyframes = node => node.type === 'atrule' && /^(?:-\w+-)?keyframes$/i.test(node.name);
const ancestors = node => {
  const parents = [];
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) parents.unshift(p);
  return parents;
};

// Split selector lists without splitting functional pseudo-classes or attribute values.
export function splitSelectors(selector) {
  const parts = []; let start = 0, depth = 0, quote = '';
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '\\') { i++; continue; }
    if (quote) { if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) { parts.push(selector.slice(start, i).trim()); start = i + 1; }
  }
  parts.push(selector.slice(start).trim());
  return parts.filter(Boolean);
}

function rootKind(selector, shadow, scoped) {
  if (shadow) return 'shadow';
  if (scoped) return 'scoped';
  if (/^:host(?:\b|\()/i.test(selector)) return 'host-pseudo-light';
  if (/^eui-[\w-]+(?=$|[^\w-])/i.test(selector)) return 'element-anchor';
  // Recognize the deliberately narrow zero-specificity owner guards used by
  // EUI. Mixed or arbitrary functional selectors remain review candidates.
  const guard = /^:where\(([^()]*)\)(?:$|\s|>)/i.exec(selector);
  if (guard && splitSelectors(guard[1]).length && splitSelectors(guard[1]).every(part => /^(?:eui-|\.eui-)[\w-]+(?:\s+\.[\w-]+)?$/i.test(part))) return 'element-anchor';
  if (/^\.eui-/.test(selector)) return 'prefixed-class';
  if (/^\./.test(selector)) return 'generic-class';
  if (/^[a-z][\w-]*(?=$|[^\w-])/i.test(selector)) return 'native-element';
  return 'other';
}
const dimension = /(?<![\w.-])-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|r?em|v[wh]|vmin|vmax|ch)\b/gi;
const color = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b|\b(?:rgba?|hsla?)\s*\(/gi;
const physical = /^(?:left|right|(?:margin|padding|border|inset)-(?:left|right)(?:-|$)|border-(?:top|bottom)-(?:left|right)-radius$)/;
const layout = /^(?:(?:min-|max-)?(?:width|height|inline-size|block-size)|overflow(?:-[xy])?|white-space|text-wrap(?:-mode)?|flex(?:-basis)?|grid-template-(?:columns|rows)|z-index)$/;

// Source-level diagnostics only: no Sass expansion, computed specificity or cascade.
export function inspectStylesheet(file, text, { shadow = false, scoped = false, semantic = new Set(), component = new Set() } = {}) {
  const ast = postcss.parse(withoutComments(text.replace(/\r\n/g, '\n')), { from: file });
  const result = { file, lines: text.split(/\r?\n/).length, rules: 0, declarations: 0, maxDepth: 0,
    roots: [], deepRules: [], important: [], physical: [], layout: [], literalDimensions: [], literalColors: [],
    tokenDeclarations: 0, semanticDeclarations: 0, componentDeclarations: 0, keyframes: [], groups: [] };
  ast.walkAtRules(node => { if (keyframes(node)) result.keyframes.push({ name: node.params, line: line(node) }); });
  ast.walkRules(rule => {
    const parents = ancestors(rule);
    if (parents.some(keyframes)) return;
    result.rules++;
    const ruleParents = parents.filter(p => p.type === 'rule');
    const depth = ruleParents.length + 1;
    result.maxDepth = Math.max(result.maxDepth, depth);
    if (depth === 1) for (const selector of splitSelectors(rule.selector)) result.roots.push({ selector, line: line(rule), kind: rootKind(selector, shadow, scoped) });
    if (depth >= 4) result.deepRules.push({ line: line(rule), depth, selector: ruleParents.concat(rule).map(r => r.selector).join(' / ') });
  });
  ast.walkDecls(decl => {
    if (decl.prop.startsWith('$') || decl.prop.startsWith('--') || ancestors(decl).some(keyframes)) return;
    result.declarations++;
    const item = { line: line(decl), property: decl.prop, value: decl.value };
    if (decl.important) result.important.push(item);
    if (physical.test(decl.prop)) result.physical.push(item);
    if (layout.test(decl.prop)) result.layout.push(item);
    // Count declarations, not individual literals. Ignore quoted strings and URL payloads.
    const value = decl.value.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)/gi, '');
    if ([...value.matchAll(dimension)].length) result.literalDimensions.push(item);
    if ([...value.matchAll(color)].length) result.literalColors.push(item);
    const names = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(m => m[1]);
    if (names.length) result.tokenDeclarations++;
    if (names.some(n => semantic.has(n))) result.semanticDeclarations++;
    if (names.some(n => component.has(n))) result.componentDeclarations++;
  });
  ast.walk(node => {
    if (!node.nodes || (node.type !== 'rule' && node.type !== 'atrule') || ancestors(node).some(keyframes) || keyframes(node)) return;
    const decls = node.nodes.filter(d => d.type === 'decl' && !d.prop.startsWith('$') && !d.prop.startsWith('--'));
    if (new Set(decls.map(d => d.prop)).size < 3) return;
    // Keep declaration order: shorthand/longhand ordering can affect meaning.
    result.groups.push({ line: line(node), context: ancestors(node).concat(node).map(n => n.type === 'rule' ? n.selector : `@${n.name} ${n.params}`).join(' / '),
      signature: JSON.stringify(decls.map(d => [d.prop, d.value.trim(), !!d.important])) });
  });
  return result;
}

function styleOwners(root, sources) {
  const owners = [];
  for (const path of sources) {
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    for (const cls of source.statements.filter(ts.isClassDeclaration)) {
      for (const decorator of ts.getDecorators(cls) ?? []) {
        const call = decorator.expression;
        if (!ts.isCallExpression(call) || call.expression.getText(source) !== 'Component') continue;
        const options = call.arguments[0];
        if (!options || !ts.isObjectLiteralExpression(options)) throw new Error(`Nonliteral component options: ${path}`);
        const props = new Map(options.properties.filter(ts.isPropertyAssignment).map(p => [p.name.getText(source).replace(/^['"]|['"]$/g, ''), p.initializer]));
        const tag = props.get('tag');
        if (!tag || !ts.isStringLiteralLike(tag)) throw new Error(`Nonliteral component tag: ${path}`);
        const styles = new Set();
        const collect = node => {
          if (ts.isStringLiteralLike(node)) styles.add(slash(relative(root, resolve(dirname(path), node.text))));
          else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(collect);
          else if (ts.isObjectLiteralExpression(node)) node.properties.forEach(p => {
            if (!ts.isPropertyAssignment(p)) throw new Error(`Unsupported style association: ${path}`);
            collect(p.initializer);
          });
          else throw new Error(`Unsupported style association: ${path}`);
        };
        for (const name of ['styleUrl', 'styleUrls']) if (props.has(name)) collect(props.get(name));
        const shadow = props.get('shadow');
        const encapsulation = shadow && shadow.kind !== ts.SyntaxKind.FalseKeyword ? 'shadow' : props.get('scoped')?.kind === ts.SyntaxKind.TrueKeyword ? 'scoped' : 'light';
        owners.push({ tag: tag.text, source: slash(relative(root, path)), encapsulation, styles: [...styles].sort() });
      }
    }
  }
  return owners.sort((a, b) => a.tag.localeCompare(b.tag, 'en'));
}

function repeated(files, select, key) {
  const index = new Map();
  for (const file of files) for (const item of select(file)) {
    const id = key(item);
    if (!index.has(id)) index.set(id, []);
    index.get(id).push({ file: file.file, ...item });
  }
  return [...index.entries()].filter(([, items]) => new Set(items.map(i => i.file)).size > 1).map(([key, occurrences]) => ({ key, occurrences }));
}

export function auditCss(root = rootPath) {
  const components = walk(join(root, 'src/components'));
  const theme = walk(join(root, 'packages/core/theme'));
  const owners = styleOwners(root, components.filter(p => p.endsWith('.tsx')));
  const semantic = new Set(Object.keys(readSemanticTokens(root))), component = new Set(Object.keys(readComponentTokens(root)));
  const files = [...components, ...theme].filter(p => p.endsWith('.scss')).map(path => {
    const file = slash(relative(root, path));
    const declaredBy = owners.filter(o => o.styles.includes(file));
    const kind = file === 'packages/core/theme/tokens.scss' ? 'generated' : file.startsWith('packages/core/theme/') ? 'theme' : 'component';
    return { kind, owners: declaredBy.map(o => o.tag), ...inspectStylesheet(file, readFileSync(path, 'utf8'), {
      shadow: declaredBy.length > 0 && declaredBy.every(o => o.encapsulation === 'shadow'),
      scoped: declaredBy.length > 0 && declaredBy.every(o => o.encapsulation === 'scoped'), semantic, component }) };
  });
  const authored = files.filter(f => f.kind !== 'generated');
  const light = files.filter(f => f.kind === 'component' && f.roots.some(r => !['shadow', 'scoped'].includes(r.kind)));
  const rootCounts = {};
  for (const f of light) for (const r of f.roots) rootCounts[r.kind] = (rootCounts[r.kind] ?? 0) + 1;
  const sum = key => authored.reduce((n, f) => n + (Array.isArray(f[key]) ? f[key].length : f[key]), 0);
  return { scope: 'Handwritten core SCSS source; generated token stylesheet inventoried separately. No Sass expansion or computed CSS cascade.',
    summary: { stylesheets: files.length, authored: authored.length, componentStylesheets: files.filter(f => f.kind === 'component').length,
      components: owners.length, lightDom: owners.filter(o => o.encapsulation === 'light').length, shadowDom: owners.filter(o => o.encapsulation === 'shadow').length, scopedDom: owners.filter(o => o.encapsulation === 'scoped').length,
      rules: sum('rules'), declarations: sum('declarations'), maxDepth: Math.max(...authored.map(f => f.maxDepth)), deepRules: sum('deepRules'),
      important: sum('important'), physical: sum('physical'), layout: sum('layout'), literalColors: sum('literalColors'), literalDimensions: sum('literalDimensions'),
      tokenDeclarations: sum('tokenDeclarations'), semanticDeclarations: sum('semanticDeclarations'), componentDeclarations: sum('componentDeclarations'),
      semanticStylesheets: authored.filter(f => f.semanticDeclarations).length, componentTokenStylesheets: authored.filter(f => f.componentDeclarations).length, lightRootKinds: rootCounts },
    missingStyles: owners.flatMap(o => o.styles.filter(s => !files.some(f => f.file === s)).map(file => ({ tag: o.tag, file }))),
    unownedComponentStyles: files.filter(f => f.kind === 'component' && !f.owners.length).map(f => f.file),
    repeatedRoots: repeated(light, f => f.roots.filter(r => r.kind !== 'element-anchor' && r.kind !== 'host-pseudo-light'), r => r.selector),
    repeatedKeyframes: repeated(light, f => f.keyframes, r => r.name),
    repeatedDeclarationGroups: repeated(light, f => f.groups, r => r.signature), owners, files };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = auditCss();
  console.log(JSON.stringify(process.argv.includes('--summary') ? report.summary : report, null, 2));
}
