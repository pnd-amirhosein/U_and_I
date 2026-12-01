import fs from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

import { log } from '../../_shared/logger.mjs';
import { tokenMetadataDefinitions, scanTokenSource, expandSharedStyles } from '../../audit-tokens.mjs';
import { PATHS, ROOT } from '../config';
import type { ManifestToken } from '../types/manifest';
import type { NormalizedComponent } from '../types/pipeline';
import { readJson, writeJson } from '../utils/json';

// Follow the literal Stencil style associations, including shared ../ styles.
// Expand our declaration-only shared mixins, not arbitrary Sass imports.
function declaredStyles(source: ts.SourceFile, tag: string): string[] {
  const paths = new Set<string>();
  function collect(value: ts.Expression): void {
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
      const key = (property: ts.PropertyAssignment) => property.name.getText(source).replace(/^['"]|['"]$/g, '');
      const tagValue = properties.find(property => key(property) === 'tag')?.initializer;
      if (!tagValue || !ts.isStringLiteralLike(tagValue) || tagValue.text !== tag) continue;
      for (const property of properties) {
        if (['styleUrl', 'styleUrls'].includes(key(property))) collect(property.initializer);
      }
    }
  }
  return [...paths];
}

async function componentTokens(
  component: NormalizedComponent,
  definitions: Map<string, string>
): Promise<{ tokens: ManifestToken[]; required: number; fallback: number }> {
  const sourcePath = path.resolve(ROOT, component.sourceFile);
  const sourceText = await fs.readFile(sourcePath, 'utf8');
  const source = ts.createSourceFile(sourcePath, sourceText, ts.ScriptTarget.Latest, true);
  const files = declaredStyles(source, component.tag).map(file => path.resolve(path.dirname(sourcePath), file));
  // A token is fallback-backed only if every occurrence has a fallback.
  const names = new Map<string, boolean>();

  for (const text of [sourceText, ...await Promise.all(files.map(async file => expandSharedStyles(ROOT, file, await fs.readFile(file, 'utf8'))))]) {
    for (const { name, fallback } of scanTokenSource(text).references) {
      names.set(name, (names.get(name) ?? true) && fallback);
    }
  }

  const tokens = [...names.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map(name => ({ name, value: definitions.get(name) }));
  const unresolved = tokens.filter(token => token.value === undefined);
  const fallback = unresolved.filter(token => names.get(token.name)).length;
  return { tokens, required: unresolved.length - fallback, fallback };
}

export async function extractTokens(): Promise<void> {
  log.step('Resolving component token usage');

  const components = await readJson<NormalizedComponent[]>(PATHS.normalizedProps);
  const definitions: Map<string, string> = tokenMetadataDefinitions(ROOT, await fs.readFile(PATHS.tokenSource, 'utf8'));

  let usages = 0;
  let unresolved = 0;
  let fallbackBacked = 0;

  for (const component of components) {
    const result = await componentTokens(component, definitions);
    component.tokens = result.tokens;
    usages += result.tokens.length;
    unresolved += result.required;
    fallbackBacked += result.fallback;
  }

  await writeJson(PATHS.normalizedProps, components);

  log.success(`Resolved ${usages} token usages from ${definitions.size} definitions.`);
  if (fallbackBacked) log.info(`${fallbackBacked} token usages outside the generated registry have explicit fallbacks.`);
  if (unresolved) log.warn(`${unresolved} token usages outside the generated registry lack a fallback.`);
}
