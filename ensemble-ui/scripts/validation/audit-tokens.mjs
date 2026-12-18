import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

// Static inventory only: not a Sass parser, CSS cascade evaluator or build gate.
// Keep quoted strings (including TS template literals) and preserve line numbers.
export function withoutComments(text) {
  return text.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*)/g,
    (match, quoted) => quoted ?? match.replace(/[^\n]/g, ' '));
}

// Semantic roles are override hooks with local primitive fallbacks, not root aliases.
// A root alias would resolve its primitive at the root and mask descendant overrides.
function readTokenRegistry(root, filename) {
  try {
    return JSON.parse(readFileSync(join(root, 'packages/core/tokens', filename), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

export function readSemanticTokens(root) {
  return readTokenRegistry(root, 'semantic.json');
}

export function readComponentTokens(root) {
  return readTokenRegistry(root, 'component.json');
}

export function scanTokenSource(text) {
  const source = withoutComments(text);
  const line = index => source.slice(0, index).split('\n').length;
  const references = [...source.matchAll(/var\(\s*(--[\w-]+)\s*(,|\))/g)]
    .map(match => {
      const ref = { name: match[1], line: line(match.index), fallback: match[2] === ',' };
      if (ref.name.startsWith('--eui-') && ref.fallback) {
        const primitive = source.slice(match.index + match[0].length).match(/^\s*var\(\s*(--[\w-]+)\s*\)\s*\)/);
        if (primitive) ref.primitiveFallback = primitive[1];
        const semantic = source.slice(match.index + match[0].length).match(/^\s*var\(\s*(--[\w-]+)\s*,\s*var\(\s*--[\w-]+\s*\)\s*\)\s*\)/);
        if (semantic) ref.semanticFallback = semantic[1];
      }
      return ref;
    });
  const definitions = [...source.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)]
    .map(match => ({ name: match[1], value: match[2].trim(), line: line(match.index) }));
  const typographyMismatches = [...source.matchAll(/\bfont-family\s*:\s*var\(\s*(--font-[\w-]+-fontSize)\s*\)/g)]
    .map(match => ({ name: match[1], line: line(match.index) }));
  const darkQueries = [...source.matchAll(/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/g)].length;
  const schemeBlocks = [...source.matchAll(/@include\s+scheme\.(?:dark|shadow-dark)\s*\{/g)].length;
  return { references, definitions, typographyMismatches, darkQueries, schemeBlocks };
}

// Resolve only the two declaration-only EUI styling foundations. This is not a
// general Sass evaluator: selector/state ownership remains at the include site.
// Keep metadata precise instead of assigning every token in a module to each owner.
const sharedStyles = new Map([
  ['popup', 'popup'], ['textControl', 'text-control'],
]);

export function expandSharedStyles(root, file, text) {
  const source = withoutComments(text);
  if (!/@(?:use|include)\b[^;{}]*\b(?:popup|textControl|text-control)\b/.test(source)) return text;
  const ast = postcss.parse(source, { from: file });
  const modules = new Map();
  ast.walkAtRules('use', use => {
    const match = /^(["'])([^"']+)\1(?:\s+as\s+([\w*-]+))?(.*)$/.exec(use.params);
    if (!match) return;
    const [, , url, alias, rest] = match;
    const imported = resolve(dirname(file), url);
    const module = sharedStyles.get(alias);
    const recognized = [...sharedStyles].some(([, name]) => {
      const base = resolve(root, 'packages/core/theme', name);
      return [base, `${base}.scss`, resolve(dirname(base), `_${name}.scss`)].includes(imported);
    });
    if (!module && !recognized) return;
    const expected = module && resolve(root, 'packages/core/theme', module);
    if (imported !== expected || rest.trim() || modules.has(alias)) {
      throw new Error(`${file}: unexpected shared style import ${use.params}`);
    }
    const moduleFile = resolve(dirname(expected), `_${module}.scss`);
    const definitions = postcss.parse(withoutComments(readFileSync(moduleFile, 'utf8')), { from: moduleFile });
    const mixins = new Map();
    for (const node of definitions.nodes) {
      if (node.type !== 'atrule' || node.name !== 'mixin' || !/^[\w-]+$/.test(node.params) ||
          mixins.has(node.params) || !node.nodes?.length || node.nodes.some(n => n.type !== 'decl' || n.prop.startsWith('$') || n.prop.startsWith('--') || /\$|#\{/.test(n.value))) {
        throw new Error(`${moduleFile}: expected unique, declaration-only mixins without parameters`);
      }
      mixins.set(node.params, node.nodes);
    }
    modules.set(alias, mixins);
    use.remove();
  });
  ast.walkAtRules('include', include => {
    const match = /^(popup|textControl)\.([\w-]+)$/.exec(include.params);
    if (!/^(popup|textControl)\./.test(include.params)) return;
    const declarations = match && modules.get(match[1])?.get(match[2]);
    if (!declarations || include.nodes) throw new Error(`${file}: unsupported shared style include ${include.params}`);
    include.replaceWith(...declarations.map(declaration => declaration.clone()));
  });
  return ast.toString();
}

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  }).sort();
}

export const externalThemeTokenNames = Object.freeze(['--icon-color']);

// Shared metadata values are documented light fallbacks, not computed colors.
export function tokenMetadataDefinitions(root, css) {
  const definitions = new Map(scanTokenSource(css).definitions.map(({ name, value }) => [name, value.replace(/\s+/g, ' ')]));
  const semantic = readSemanticTokens(root);
  for (const [name, role] of Object.entries(semantic)) {
    if (definitions.has(role.light)) definitions.set(name, `var(${role.light})`);
  }
  for (const [name, role] of Object.entries(readComponentTokens(root))) {
    if (!definitions.has(name) && definitions.has(role.fallback)) {
      const fallback = semantic[role.fallback];
      definitions.set(name, fallback ? `var(${role.fallback}, var(${fallback.light}))` : `var(${role.fallback})`);
    }
  }
  return definitions;
}

export function auditTokens(root, primitiveCss) {
  const generated = join(root, 'packages/core/theme/tokens.scss');
  const definitions = scanTokenSource(primitiveCss ?? readFileSync(generated, 'utf8')).definitions;
  const names = new Set(definitions.map(token => token.name));
  const semantic = readSemanticTokens(root);
  const component = readComponentTokens(root);
  const registered = name => Object.hasOwn(semantic, name) || Object.hasOwn(component, name);
  const paths = [...walk(join(root, 'src/components')), ...walk(join(root, 'packages/core/theme'))]
    .filter(path => path !== generated && /\.(scss|tsx)$/.test(path));
  const files = paths.map(path => ({ file: relative(root, path).replaceAll('\\', '/'), ...scanTokenSource(readFileSync(path, 'utf8')) }));
  const references = files.flatMap(file => file.references.map(ref => ({ file: file.file, ...ref })));
  const used = new Set(references.map(ref => ref.name));
  const outsideGenerated = references.filter(ref => !names.has(ref.name));
  // A local definition is only evidence of a declaration, not of cascade availability.
  const localNames = new Set(files.flatMap(file => file.definitions.map(token => token.name)));
  const semanticReferences = outsideGenerated.filter(ref => Object.hasOwn(semantic, ref.name));
  const componentReferences = outsideGenerated.filter(ref => Object.hasOwn(component, ref.name));
  const external = outsideGenerated.filter(ref => !localNames.has(ref.name) && !registered(ref.name));
  const componentMismatches = componentReferences.filter(ref => {
    const role = component[ref.name];
    const fallback = Object.hasOwn(semantic, role.fallback) ? ref.semanticFallback : ref.primitiveFallback;
    return !ref.fallback || fallback !== role.fallback || !ref.file.startsWith(`src/components/${role.component}/`);
  });
  const componentMissingFallbacks = Object.entries(component)
    .filter(([name, role]) => !names.has(role.fallback) && !Object.hasOwn(semantic, role.fallback))
    .map(([name, role]) => ({ name, fallback: role.fallback }));
  const componentNameCollisions = Object.keys(component).filter(name => names.has(name) || Object.hasOwn(semantic, name));
  const semanticMismatches = semanticReferences.filter(ref => {
    const role = semantic[ref.name];
    return !ref.fallback || ![role.light, role.dark].includes(ref.primitiveFallback);
  });
  const semanticMissingPrimitives = Object.entries(semantic).flatMap(([name, role]) =>
    ['light', 'dark'].filter(scheme => !names.has(role[scheme])).map(scheme => ({ name, scheme, primitive: role[scheme] })));
  return {
    definitions: definitions.map(token => ({ ...token, uses: references.filter(ref => ref.name === token.name).length })),
    semanticDefinitions: Object.entries(semantic).map(([name, role]) => ({ name, ...role, uses: semanticReferences.filter(ref => ref.name === name).length })),
    componentDefinitions: Object.entries(component).map(([name, role]) => ({ name, ...role, uses: componentReferences.filter(ref => ref.name === name).length })),
    componentReferences,
    componentMismatches,
    componentMissingFallbacks,
    componentNameCollisions,
    semanticReferences,
    semanticMismatches,
    semanticMissingPrimitives,
    unregisteredSemanticReferences: external.filter(ref => ref.name.startsWith('--eui-')),
    duplicateDefinitions: [...names].filter(name => definitions.filter(token => token.name === name).length > 1),
    unused: [...names].filter(name => !used.has(name)).sort(),
    outsideGenerated,
    locallyDefinedReferences: outsideGenerated.filter(ref => localNames.has(ref.name) && !registered(ref.name)),
    optionalExternal: external.filter(ref => ref.fallback),
    missingRequired: [...external.filter(ref => !ref.fallback), ...semanticReferences.filter(ref => !ref.fallback), ...componentReferences.filter(ref => !ref.fallback)],
    typographyMismatches: files.flatMap(file => file.typographyMismatches.map(ref => ({ file: file.file, ...ref }))),
    files: files.map(file => ({ file: file.file, references: file.references.length, uniqueNames: new Set(file.references.map(ref => ref.name)).size, darkQueries: file.darkQueries, schemeBlocks: file.schemeBlocks })),
    referenceCount: references.length,
    uniqueReferencedNames: used.size,
    referencedGeneratedNames: [...names].filter(name => used.has(name)).length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(auditTokens(fileURLToPath(new URL('../../', import.meta.url))), null, 2));
}
