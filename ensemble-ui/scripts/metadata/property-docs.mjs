import { createRequire } from 'node:module';
const ts = createRequire(import.meta.url)('typescript');

// Syntax-only classification. Never evaluate an initializer or resolve arbitrary code.
function literal(node) {
  if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node) ||
      [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) return true;
  if (ts.isPrefixUnaryExpression(node)) return [ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken].includes(node.operator) && ts.isNumericLiteral(node.operand);
  if (ts.isArrayLiteralExpression(node)) return node.elements.every(literal);
  if (ts.isObjectLiteralExpression(node)) return node.properties.every(p => ts.isPropertyAssignment(p) &&
    (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name) || ts.isNumericLiteral(p.name)) && literal(p.initializer));
  return false;
}

export function propertyDocumentation(node, source) {
  const description = (node.jsDoc ?? []).map(doc => ts.getTextOfJSDocComment(doc.comment)?.trim()).filter(Boolean).join('\n\n').replaceAll('\r\n', '\n');
  return {
    description,
    declaredType: node.type?.getText(source).replaceAll('\r\n', '\n') ?? null,
    defaultKind: !node.initializer ? 'none' : literal(node.initializer) ? 'literal' : 'expression',
    deprecated: (node.jsDoc ?? []).some(doc => doc.tags?.some(tag => tag.tagName.text === 'deprecated')),
  };
}

export function comparePropertyDocumentation(source, components) {
  const differences = [];
  const missingDescriptions = [];
  let total = 0, documented = 0;
  const defaults = { none: 0, literal: 0, expression: 0 };
  for (const component of source) {
    const actual = new Map((components?.[component.tag]?.props ?? []).map(p => [p.name, p]));
    for (const prop of component.members.Prop) {
      total++;
      const key = `${component.tag}.${prop.name}`;
      const expected = prop.documentation;
      defaults[expected.defaultKind]++;
      if (expected.description) documented++; else missingDescriptions.push(key);
      const doc = actual.get(prop.name)?.documentation;
      if (!doc || Object.keys(expected).some(k => doc[k] !== expected[k])) differences.push(key);
    }
  }
  return { total, documented, defaults, missingDescriptions, differences, passed: !missingDescriptions.length && !differences.length };
}
