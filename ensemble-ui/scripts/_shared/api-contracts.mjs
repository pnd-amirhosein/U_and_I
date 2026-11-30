import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const ts = createRequire(import.meta.url)('typescript');
const printer = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });
const decorators = node => ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
const decorator = (node, name) => decorators(node).find(d =>
  ts.isCallExpression(d.expression) && d.expression.expression.getText() === name);
const print = (node, source) => printer.printNode(ts.EmitHint.Unspecified, node, source).trim();
const sorted = entries => Object.fromEntries([...entries].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));

function parse(file, text, kind = ts.ScriptKind.TSX) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  if (source.parseDiagnostics.length) throw new Error(`Cannot parse API source: ${file}`);
  return source;
}

/** Source declaration inventory; not a substitute for generated declaration or runtime tests. */
export function inspectComponents(file, text) {
  const source = parse(file, text);
  const components = [];
  for (const cls of source.statements.filter(ts.isClassDeclaration)) {
    const component = decorator(cls, 'Component');
    if (!component) continue;
    const options = component.expression.arguments[0];
    const tag = options && ts.isObjectLiteralExpression(options) && options.properties.find(p =>
      ts.isPropertyAssignment(p) && p.name.getText(source) === 'tag');
    if (!tag || !ts.isStringLiteral(tag.initializer)) throw new Error(`Expected literal component tag: ${file}`);
    const contracts = new Map();
    const slots = new Set();
    const customEvents = new Set();
    for (const member of cls.members) {
      for (const kind of ['Prop', 'Event', 'Method']) {
        if (!decorator(member, kind)) continue;
        const name = member.name?.getText(source);
        if (!name) throw new Error(`Unnamed ${kind}: ${file}`);
        const key = `${kind}:${name}`;
        if (contracts.has(key)) throw new Error(`Duplicate declaration ${tag.initializer.text}.${key}`);
        // Remove method implementation; retain decorators, parameters, modifiers and return type.
        const signature = ts.isMethodDeclaration(member)
          ? ts.factory.updateMethodDeclaration(member, member.modifiers, member.asteriskToken,
              member.name, member.questionToken, member.typeParameters, member.parameters, member.type, undefined)
          : member;
        contracts.set(key, print(signature, source));
      }
    }
    function visit(node) {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText(source) === 'slot') {
        const attr = node.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText(source) === 'name');
        slots.add(!attr ? '(default)' : attr.initializer && ts.isStringLiteral(attr.initializer)
          ? attr.initializer.text : '(dynamic)');
      }
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'CustomEvent') {
        const arg = node.arguments?.[0];
        customEvents.add(arg && ts.isStringLiteralLike(arg) ? arg.text : '(dynamic)');
      }
      ts.forEachChild(node, visit);
    }
    visit(cls);
    components.push([tag.initializer.text, {
      members: sorted(contracts), slots: [...slots].sort(), customEvents: [...customEvents].sort(),
    }]);
  }
  return components;
}

export function inventory(root) {
  const components = new Map();
  for (const file of readdirSync(join(root, 'src/components'), { recursive: true }).filter(f => f.endsWith('.tsx'))) {
    for (const [tag, api] of inspectComponents(file, readFileSync(join(root, 'src/components', file), 'utf8'))) {
      if (components.has(tag)) throw new Error(`Duplicate component tag: ${tag}`);
      components.set(tag, api);
    }
  }
  const types = new Map();
  // Shared data records and literal unions used by component contracts. Not a claim that every type is a root export.
  for (const file of ['types.ts', 'enums.ts']) {
    const source = parse(file, readFileSync(join(root, 'packages/core/utils/helpers', file), 'utf8'), ts.ScriptKind.TS);
    for (const node of source.statements) {
      if ((ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) &&
          node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) {
        types.set(`${file}:${node.name.text}`, print(node, source));
      }
    }
  }
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const entryFields = Object.fromEntries(['name', 'types', 'main', 'module', 'collection', 'collection:main', 'unpkg']
    .filter(key => Object.hasOwn(pkg, key)).map(key => [key, pkg[key]]));
  return { schemaVersion: 1, components: sorted(components), sharedTypes: sorted(types), entryFields, exports: pkg.exports };
}

/** Conservative review gate: additions allowed; existing declarations must remain identical. */
export function compareContracts(baseline, current) {
  if (baseline.schemaVersion !== 1 || current.schemaVersion !== 1) throw new Error('Unsupported API snapshot schema');
  const issues = [];
  function compareEntries(previous, next, label) {
    for (const [key, expected] of Object.entries(previous)) {
      if (!Object.hasOwn(next, key)) issues.push(`${label}${key}: removed`);
      else if (JSON.stringify(expected) !== JSON.stringify(next[key])) issues.push(`${label}${key}: changed`);
    }
  }
  for (const [tag, api] of Object.entries(baseline.components)) {
    if (!Object.hasOwn(current.components, tag)) { issues.push(`${tag}: removed`); continue; }
    const actual = current.components[tag];
    compareEntries(api.members, actual.members, `${tag} `);
    for (const key of ['slots', 'customEvents']) {
      for (const item of api[key]) if (!actual[key].includes(item)) issues.push(`${tag} ${key}:${item}: removed`);
    }
  }
  compareEntries(baseline.sharedTypes, current.sharedTypes, 'Shared type ');
  compareEntries(baseline.entryFields, current.entryFields, 'Package field ');
  compareEntries(baseline.exports, current.exports, 'Package export ');
  return issues;
}

export function countContracts(api) {
  const counts = { components: 0, Prop: 0, Event: 0, Method: 0, slots: 0, customEvents: 0 };
  for (const component of Object.values(api.components)) {
    counts.components++;
    for (const key of Object.keys(component.members)) counts[key.split(':')[0]]++;
    counts.slots += component.slots.length;
    counts.customEvents += component.customEvents.length;
  }
  return counts;
}
