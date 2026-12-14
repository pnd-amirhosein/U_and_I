import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';
import { tokenMetadataDefinitions, scanTokenSource, expandSharedStyles, readSemanticTokens, readComponentTokens, externalThemeTokenNames } from '../validation/audit-tokens.mjs';

const portable = value => value.replaceAll('\\', '/');
export const tokenSourcePath = 'packages/core/theme/tokens.scss';

// Follow the literal Stencil style associations, including shared ../ styles.
// Expand our declaration-only shared mixins, not arbitrary Sass imports.
export function declaredStyles(source, tag) {
  const paths = new Set();
  function collect(value) {
    if (ts.isStringLiteralLike(value)) paths.add(value.text);
    else if (ts.isArrayLiteralExpression(value)) value.elements.forEach(collect);
    else if (ts.isObjectLiteralExpression(value)) {
      for (const property of value.properties) {
        if (!ts.isPropertyAssignment(property)) throw new Error(`Unsupported styleUrls entry in ${source.fileName}`);
        collect(property.initializer);
      }
    } else throw new Error(`Unsupported styleUrl expression in ${source.fileName}`);
  }
  for (const statement of source.statements) {
    if (!ts.isClassDeclaration(statement)) continue;
    for (const decorator of ts.getDecorators(statement) ?? []) {
      const call = decorator.expression;
      if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== 'Component') continue;
      const argument = call.arguments[0];
      if (!argument || !ts.isObjectLiteralExpression(argument)) continue;
      const properties = argument.properties.filter(ts.isPropertyAssignment);
      const key = (property) => property.name.getText(source).replace(/^['"]|['"]$/g, '');
      const tagValue = properties.find(property => key(property) === 'tag')?.initializer;
      if (!tagValue || !ts.isStringLiteralLike(tagValue) || tagValue.text !== tag) continue;
      for (const property of properties) {
        if (['styleUrl', 'styleUrls'].includes(key(property))) collect(property.initializer);
      }
    }
  }
  return [...paths];
}

/** Static reference inventory, including only the existing supported shared mixins. */
export function inspectComponentTokens(root, component, definitions) {
  const sourcePath = path.resolve(root, component.sourceFile);
  const sourceText = readFileSync(sourcePath, 'utf8');
  const source = ts.createSourceFile(sourcePath, sourceText, ts.ScriptTarget.Latest, true);
  const files = declaredStyles(source, component.tag).map(file => path.resolve(path.dirname(sourcePath), file));
  const names = new Map();
  const localNames = new Set();
  for (const text of [sourceText, ...files.map(file => expandSharedStyles(root, file, readFileSync(file, 'utf8')))]) {
    const scan = scanTokenSource(text);
    for (const { name } of scan.definitions) localNames.add(name);
    for (const { name, fallback } of scan.references) names.set(name, (names.get(name) ?? true) && fallback);
  }
  const tokens = [...names.keys()].sort((a, b) => a.localeCompare(b)).map(name => ({ name, ...(definitions.has(name) ? { value: definitions.get(name) } : {}) }));
  const unregistered = tokens.filter(token => !definitions.has(token.name)).map(({ name }) => ({
    name, kind: externalThemeTokenNames.includes(name) ? 'external' : localNames.has(name) ? 'local' : 'unknown',
    allOccurrencesHaveFallback: names.get(name),
  }));
  return { tokens, styleContract: { styles: files.map(file => portable(path.relative(root, file))).sort(), unregistered },
    required: unregistered.filter(ref => !ref.allOccurrencesHaveFallback).length,
    fallback: unregistered.filter(ref => ref.allOccurrencesHaveFallback).length };
}

const capitalize = text => text[0].toUpperCase() + text.slice(1);
const words = text => text.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('-', ' ').toLowerCase();
function primitiveDescription(name) {
  const [, family, role] = /^--([^-]+)-(.+)$/.exec(name) ?? [];
  if (family === 'color') return `${capitalize(words(role))} palette shade.`;
  if (family === 'space') return `Spacing scale: ${role}.`;
  if (family === 'radius') return `Corner radius scale: ${role}.`;
  if (family === 'shadow') return `Shadow elevation scale: ${role}.`;
  if (family === 'transition') return `Transition timing and easing: ${role}.`;
  if (family === 'font') {
    const [target, attribute] = role.split('-');
    const label = { fontFamily: 'font family stack', fontSize: 'font size', fontWeight: 'font weight' }[attribute];
    if (label) return `${capitalize(words(target))} ${label}.`;
  }
  throw Error(`Unknown primitive description family: ${name}`);
}

/** Catalog derived from canonical registries; no CSS aliases or evaluated cascade. */
export function readTokenCatalog(root, css = readFileSync(path.join(root, tokenSourcePath), 'utf8')) {
  const catalog = {};
  const add = (name, entry) => {
    if (Object.hasOwn(catalog, name)) throw Error(`Duplicate token definition: ${name}`);
    catalog[name] = entry;
  };
  for (const { name, value } of scanTokenSource(css).definitions) {
    add(name, { layer: 'primitive', description: primitiveDescription(name), value: value.replace(/\s+/g, ' ') });
  }
  if (!Object.keys(catalog).length) throw Error('Empty primitive token catalog');
  // The token audit readers tolerate absent registries for legacy inventory tools; the public catalog does not.
  for (const file of ['semantic.json', 'component.json']) readFileSync(path.join(root, 'packages/core/tokens', file), 'utf8');
  const semantic = readSemanticTokens(root);
  const component = readComponentTokens(root);
  const primitive = name => {
    if (catalog[name]?.layer !== 'primitive') throw Error(`Unknown primitive fallback: ${name}`);
    return name;
  };
  for (const [name, role] of Object.entries(semantic)) {
    add(name, { layer: 'semantic', description: `${capitalize(words(name.slice(6)))} semantic role.`,
      lightPrimitive: primitive(role.light), darkPrimitive: primitive(role.dark) });
  }
  for (const [name, role] of Object.entries(component)) {
    const prefix = `--eui-${role.component === 'progress-bar' ? 'progressbar' : role.component}-`; // Historical tag spelling differs from its source directory.
    if (!name.startsWith(prefix)) throw Error(`Component token owner mismatch: ${name}`);
    const target = catalog[role.fallback];
    if (!target || !['primitive', 'semantic'].includes(target.layer)) throw Error(`Unknown component fallback: ${name} -> ${role.fallback}`);
    add(name, { layer: 'component', description: `${capitalize(words(role.component))}: ${words(name.slice(prefix.length))} styling hook.`,
      ownerDirectory: `src/components/${role.component}`, fallback: role.fallback,
      lightPrimitive: target.lightPrimitive ?? role.fallback, darkPrimitive: target.darkPrimitive ?? role.fallback });
  }
  for (const name of externalThemeTokenNames) {
    if (name !== '--icon-color') throw Error(`Missing external token documentation: ${name}`);
    add(name, { layer: 'external', description: 'Optional icon foreground override; inherits the surrounding text color when unset.' });
  }
  return Object.fromEntries(Object.entries(catalog).sort(([a],[b]) => a.localeCompare(b)));
}

/** Compare independently rescanned source/registry records to shipped metadata. */
export function compareTokenReference(root, source, manifest) {
  const css = readFileSync(path.join(root, tokenSourcePath), 'utf8');
  const catalog = readTokenCatalog(root, css);
  const definitions = tokenMetadataDefinitions(root, css);
  const layers = { primitive: 0, semantic: 0, component: 0, external: 0 };
  for (const token of Object.values(catalog)) layers[token.layer]++;
  const actual = manifest?.tokenCatalog ?? {};
  const missing = Object.keys(catalog).filter(name => !Object.hasOwn(actual, name));
  const extra = Object.keys(actual).filter(name => !Object.hasOwn(catalog, name));
  const differences = Object.keys(catalog).filter(name => Object.hasOwn(actual, name) && !isDeepStrictEqual(catalog[name], actual[name]));
  const componentDifferences = [];
  const unregistered = [];
  let usages = 0;
  const used = new Set();
  for (const c of source) {
    const expected = inspectComponentTokens(root, c, definitions);
    const published = manifest?.components?.[c.tag];
    usages += expected.tokens.length;
    expected.tokens.forEach(t => used.add(t.name));
    unregistered.push(...expected.styleContract.unregistered.map(ref => ({ tag: c.tag, ...ref })));
    if (!isDeepStrictEqual(expected.tokens, published?.tokens) || !isDeepStrictEqual(expected.styleContract, published?.styleContract)) componentDifferences.push(c.tag);
  }
  const unknown = unregistered.filter(ref => ref.kind === 'unknown');
  return { total: Object.keys(catalog).length, layers, documented: Object.values(catalog).filter(t => t.description.trim()).length,
    usages, components: source.length, usedCatalogTokens: Object.keys(catalog).filter(name => used.has(name)).length,
    unregistered, missing, extra, differences, componentDifferences,
    passed: !!manifest?.tokenCatalog && !missing.length && !extra.length && !differences.length && !componentDifferences.length && !unknown.length };
}
