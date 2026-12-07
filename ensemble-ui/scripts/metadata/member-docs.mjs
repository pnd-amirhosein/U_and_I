import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { propertyDocumentation } from './property-docs.mjs';
const ts = createRequire(import.meta.url)('typescript');
const text = (node, source) => node.getText(source).replaceAll('\r\n', '\n');
const decorator = (node, name) => (ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : [])
  .find(d => ts.isCallExpression(d.expression) && d.expression.expression.getText() === name)?.expression;

/** Declared payload and Stencil propagation options; never execute decorator code. */
export function eventDocumentation(node, source) {
  const name = text(node.name, source);
  const { description, deprecated } = propertyDocumentation(node, source);
  const call = decorator(node, 'Event');
  const config = { bubbles: true, composed: true, cancelable: true };
  let event = name;
  const options = call.arguments[0];
  if (call.arguments.length > 1 || (options && !ts.isObjectLiteralExpression(options))) throw Error(`Unsupported event options: ${name}`);
  for (const prop of options?.properties ?? []) {
    if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteralLike(prop.name))) throw Error(`Unsupported event option: ${name}`);
    const key = prop.name.text;
    if (key === 'eventName' && ts.isStringLiteralLike(prop.initializer)) event = prop.initializer.text;
    else if (Object.hasOwn(config, key) && [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(prop.initializer.kind)) config[key] = prop.initializer.kind === ts.SyntaxKind.TrueKeyword;
    else throw Error(`Unsupported event option: ${name}.${key}`);
  }
  if (!node.type || !ts.isTypeReferenceNode(node.type) || text(node.type.typeName, source) !== 'EventEmitter' || (node.type.typeArguments?.length ?? 0) > 1) throw Error(`Unsupported event declaration: ${name}`);
  return { name, event, detailType: node.type.typeArguments?.[0] ? text(node.type.typeArguments[0], source) : null,
    ...config, description, deprecated };
}

/** Source signature, excluding decorators and implementation. */
export function methodDocumentation(node, source) {
  const name = text(node.name, source);
  const { description, deprecated } = propertyDocumentation(node, source);
  const async = Boolean(node.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword));
  const returnType = node.type ? text(node.type, source) : null;
  const typeParameters = node.typeParameters?.length ? `<${node.typeParameters.map(p => text(p, source)).join(', ')}>` : '';
  const parameters = node.parameters.map(p => text(p, source));
  return { name, signature: `${name}${typeParameters}(${parameters.join(', ')})${returnType ? `: ${returnType}` : ''}`,
    parameters, returnType, async, description, deprecated };
}

export function compareMemberDocumentation(source, components) {
  const summary = {};
  for (const [kind, field] of [['Event', 'events'], ['Method', 'methods']]) {
    const result = { total: 0, documented: 0, missingDescriptions: [], differences: [] };
    for (const component of source) {
      const entries = components?.[component.tag]?.[field];
      const expected = component.members[kind];
      const key = `${component.tag}.${field}`;
      if (!Array.isArray(entries)) result.differences.push(key);
      const actual = new Map();
      for (const row of Array.isArray(entries) ? entries : []) {
        if (!row || typeof row.name !== 'string' || actual.has(row.name)) { result.differences.push(key); continue; }
        actual.set(row.name, row);
      }
      for (const member of expected) {
        result.total++;
        const name = `${component.tag}.${member.name}`;
        if (member.documentation.description) result.documented++; else result.missingDescriptions.push(name);
        if (!isDeepStrictEqual(actual.get(member.name), member.documentation)) result.differences.push(name);
        actual.delete(member.name);
      }
      for (const name of actual.keys()) result.differences.push(`${component.tag}.${name}`);
    }
    summary[field] = { ...result, passed: !result.missingDescriptions.length && !result.differences.length };
  }
  return { ...summary, passed: summary.events.passed && summary.methods.passed };
}
