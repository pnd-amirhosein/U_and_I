import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Static inventory only: not a Sass parser, CSS cascade evaluator or build gate.
// Keep quoted strings (including TS template literals) and preserve line numbers.
function withoutComments(text) {
  return text.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*)/g,
    (match, quoted) => quoted ?? match.replace(/[^\n]/g, ' '));
}

export function scanTokenSource(text) {
  const source = withoutComments(text);
  const line = index => source.slice(0, index).split('\n').length;
  const references = [...source.matchAll(/var\(\s*(--[\w-]+)\s*(,|\))/g)]
    .map(match => ({ name: match[1], line: line(match.index), fallback: match[2] === ',' }));
  const definitions = [...source.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)]
    .map(match => ({ name: match[1], value: match[2].trim(), line: line(match.index) }));
  const typographyMismatches = [...source.matchAll(/\bfont-family\s*:\s*var\(\s*(--font-[\w-]+-fontSize)\s*\)/g)]
    .map(match => ({ name: match[1], line: line(match.index) }));
  const darkQueries = [...source.matchAll(/@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)/g)].length;
  return { references, definitions, typographyMismatches, darkQueries };
}

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : [];
  }).sort();
}

export function auditTokens(root) {
  const generated = join(root, 'packages/core/theme/tokens.scss');
  const definitions = scanTokenSource(readFileSync(generated, 'utf8')).definitions;
  const names = new Set(definitions.map(token => token.name));
  const paths = [...walk(join(root, 'src/components')), ...walk(join(root, 'packages/core/theme'))]
    .filter(path => path !== generated && /\.(scss|tsx)$/.test(path));
  const files = paths.map(path => ({ file: relative(root, path).replaceAll('\\', '/'), ...scanTokenSource(readFileSync(path, 'utf8')) }));
  const references = files.flatMap(file => file.references.map(ref => ({ file: file.file, ...ref })));
  const used = new Set(references.map(ref => ref.name));
  const outsideGenerated = references.filter(ref => !names.has(ref.name));
  // A local definition is only evidence of a declaration, not of cascade availability.
  const localNames = new Set(files.flatMap(file => file.definitions.map(token => token.name)));
  const external = outsideGenerated.filter(ref => !localNames.has(ref.name));
  return {
    definitions: definitions.map(token => ({ ...token, uses: references.filter(ref => ref.name === token.name).length })),
    duplicateDefinitions: [...names].filter(name => definitions.filter(token => token.name === name).length > 1),
    unused: [...names].filter(name => !used.has(name)).sort(),
    outsideGenerated,
    locallyDefinedReferences: outsideGenerated.filter(ref => localNames.has(ref.name)),
    optionalExternal: external.filter(ref => ref.fallback),
    missingRequired: external.filter(ref => !ref.fallback),
    typographyMismatches: files.flatMap(file => file.typographyMismatches.map(ref => ({ file: file.file, ...ref }))),
    files: files.map(file => ({ file: file.file, references: file.references.length, uniqueNames: new Set(file.references.map(ref => ref.name)).size, darkQueries: file.darkQueries })),
    referenceCount: references.length,
    uniqueReferencedNames: used.size,
    referencedGeneratedNames: [...names].filter(name => used.has(name)).length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(auditTokens(fileURLToPath(new URL('../', import.meta.url))), null, 2));
}
