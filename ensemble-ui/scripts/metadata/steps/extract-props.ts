import fs from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

import { log } from '../../_shared/logger.mjs';
import { PATHS, ROOT } from '../config';
import type { ManifestPropConfig } from '../types/manifest';
import type { RawComponent, RawProp } from '../types/pipeline';
import { writeJson } from '../utils/json';
import { eventDocumentation, methodDocumentation } from '../member-docs.mjs';
import { slotDocumentation } from '../slot-docs.mjs';
import { propertyDocumentation } from '../property-docs.mjs';

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [];
}

function findDecorator(node: ts.Node, name: string): ts.CallExpression | undefined {
  for (const decorator of decoratorsOf(node)) {
    const expression = decorator.expression;

    if (
      ts.isCallExpression(expression) &&
      ts.isIdentifier(expression.expression) &&
      expression.expression.text === name
    ) {
      return expression;
    }
  }

  return undefined;
}

function componentTag(node: ts.ClassDeclaration, source: ts.SourceFile): string | undefined {
  const decorator = findDecorator(node, 'Component');
  const argument = decorator?.arguments[0];

  if (!argument || !ts.isObjectLiteralExpression(argument)) return undefined;

  for (const property of argument.properties) {
    if (!ts.isPropertyAssignment(property)) continue;
    if (property.name.getText(source).replace(/['"]/g, '') !== 'tag') continue;

    const value = property.initializer;
    if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) {
      return value.text;
    }
  }

  return undefined;
}

function propConfig(decorator: ts.CallExpression, source: ts.SourceFile): ManifestPropConfig {
  const config: ManifestPropConfig = {};
  const argument = decorator.arguments[0];

  if (!argument || !ts.isObjectLiteralExpression(argument)) return config;

  for (const property of argument.properties) {
    if (!ts.isPropertyAssignment(property)) continue;

    const key = property.name.getText(source).replace(/['"]/g, '');
    const value = property.initializer;

    if (
      key === 'attribute' &&
      (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value))
    ) {
      config.attribute = value.text;
    }

    if (key === 'mutable' && value.kind === ts.SyntaxKind.TrueKeyword) config.mutable = true;
    if (key === 'mutable' && value.kind === ts.SyntaxKind.FalseKeyword) config.mutable = false;
    if (key === 'reflect' && value.kind === ts.SyntaxKind.TrueKeyword) config.reflect = true;
    if (key === 'reflect' && value.kind === ts.SyntaxKind.FalseKeyword) config.reflect = false;
  }

  return config;
}

// Expand shared literal unions so a type-only refactor does not erase the
// allowed values from the existing public manifest schema.
function sharedLiteralUnions(source: ts.SourceFile): Map<string, string> {
  const unions = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isTypeAliasDeclaration(statement) || !ts.isUnionTypeNode(statement.type)) continue;
    if (statement.type.types.every(type => ts.isLiteralTypeNode(type))) {
      unions.set(statement.name.text, statement.type.getText(source));
    }
  }
  return unions;
}

function resolvePropType(type: ts.TypeNode | undefined, source: ts.SourceFile, unions: ReadonlyMap<string, string>): string | undefined {
  if (!type) return undefined;
  const raw = type.getText(source);
  if (!ts.isTypeReferenceNode(type) || !ts.isIdentifier(type.typeName)) return raw;
  if (type.typeName.text === 'Array' && type.typeArguments?.length === 1) {
    const element = type.typeArguments[0].getText(source);
    const union = unions.get(element);
    if (union) return `Array<${union}>`;
  }
  return unions.get(raw) ?? raw;
}

function extractProp(node: ts.PropertyDeclaration, source: ts.SourceFile, unions: ReadonlyMap<string, string>): RawProp | undefined {
  const decorator = findDecorator(node, 'Prop');
  if (!decorator) return undefined;

  return {
    name: node.name.getText(source),
    documentation: propertyDocumentation(node, source),
    type: resolvePropType(node.type, source, unions),
    defaultValue: node.initializer?.getText(source),
    optional: Boolean(node.questionToken),
    config: propConfig(decorator, source),
    decoratorArgs: decorator.arguments.length
      ? decorator.arguments.map(arg => arg.getText(source)).join(', ')
      : undefined
  };
}

async function extractFile(file: string, unions: ReadonlyMap<string, string>): Promise<RawComponent[]> {
  const absoluteFile = path.resolve(ROOT, file);
  const source = ts.createSourceFile(
    absoluteFile,
    await fs.readFile(absoluteFile, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  if ((source as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics.length) {
    throw new Error(`Cannot parse component source: ${file}`);
  }
  const importedUnions = new Map<string, string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    if (statement.moduleSpecifier.text !== 'packages/core/utils/helpers/types') continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const binding of bindings.elements) {
      const union = unions.get((binding.propertyName ?? binding.name).text);
      if (union) importedUnions.set(binding.name.text, union);
    }
  }
  const components: RawComponent[] = [];

  function visit(node: ts.Node): void {
    if (ts.isClassDeclaration(node)) {
      const tag = componentTag(node, source);

      if (findDecorator(node, 'Component') && !tag) throw new Error(`Expected literal component tag: ${file}`);
      if (tag) {
        const props = node.members
          .filter(ts.isPropertyDeclaration)
          .map(member => extractProp(member, source, importedUnions))
          .filter((prop): prop is RawProp => Boolean(prop));

        components.push({
          tag,
          sourceFile: path.relative(ROOT, absoluteFile).replaceAll('\\', '/'),
          props,
          slots: slotDocumentation(node, source),
          events: node.members.filter(member => findDecorator(member, 'Event')).map(member => eventDocumentation(member, source)).sort((a, b) => a.name.localeCompare(b.name)),
          methods: node.members.filter(member => findDecorator(member, 'Method')).map(member => methodDocumentation(member, source)).sort((a, b) => a.name.localeCompare(b.name))
        });
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(source);
  return components;
}

// Walk real directories only; do not follow symlinked trees or include unrelated files.
export async function discoverComponentFiles(directory = 'src/components'): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await fs.readdir(path.resolve(ROOT, directory), { withFileTypes: true })) {
    const file = `${directory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await discoverComponentFiles(file));
    else if (entry.isFile() && entry.name.endsWith('.tsx')) files.push(file);
  }
  return files.sort();
}

export async function extractProps(): Promise<void> {
  log.step('Extracting public component props');

  if (PATHS.componentsGlob !== 'src/components/**/*.tsx') {
    throw new Error(`Unsupported component discovery pattern: ${PATHS.componentsGlob}`);
  }
  const files = await discoverComponentFiles();

  if (!files.length) {
    throw new Error(`No files found matching "${PATHS.componentsGlob}".`);
  }

  const sharedTypesPath = path.resolve(ROOT, 'packages/core/utils/helpers/types.ts');
  const sharedTypes = ts.createSourceFile(sharedTypesPath, await fs.readFile(sharedTypesPath, 'utf8'), ts.ScriptTarget.Latest, true);
  const unions = sharedLiteralUnions(sharedTypes);
  const components: RawComponent[] = [];
  for (const file of files.sort()) components.push(...await extractFile(file, unions));
  components.sort((a, b) => a.tag.localeCompare(b.tag));
  if (!components.length) throw new Error('No registered components discovered.');
  if (new Set(components.map(c => c.tag)).size !== components.length) throw new Error('Duplicate component tags in metadata discovery.');

  await writeJson(PATHS.rawProps, components);

  const propCount = components.reduce((count, component) => count + component.props.length, 0);
  log.success(`Extracted ${propCount} props from ${components.length} components.`);
}
