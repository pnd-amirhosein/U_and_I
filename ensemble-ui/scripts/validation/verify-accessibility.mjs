import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { auditAccessibility } from './audit-accessibility.mjs';
import { inventory } from '../_shared/api-contracts.mjs';

const ts = createRequire(import.meta.url)('typescript');
const rootPath = fileURLToPath(new URL('../../', import.meta.url));
const sorted = items => [...items].sort();
const same = (a,b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const bindings = ['formControlName', 'formControl', 'ngModel'];
const kinds = new Set(['selection','presentation','navigation','action','composite','input','feedback']);

// Read only actual string literals from the directive's selector expression;
// do not count comments, unrelated strings or selectors from another directive.
export function inspectAngularFormContract(accessor, bridge) {
  const parse = (file, text) => {
    const source = ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
    if (source.parseDiagnostics.length) throw Error(`Invalid ${file}`);
    return source;
  };
  const stringExpression = node => {
    if (node && ts.isStringLiteralLike(node)) return node.text;
    if (node && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return stringExpression(node.left) + stringExpression(node.right);
    throw Error('Expected literal Angular selector');
  };
  const source = parse('value-accessor.ts',accessor);
  const cls = source.statements.find(n => ts.isClassDeclaration(n) && n.name?.text === 'EuiValueAccessor');
  const directive = cls && ts.getDecorators(cls)?.find(d => ts.isCallExpression(d.expression) && d.expression.expression.getText(source) === 'Directive');
  const options = directive?.expression.arguments[0];
  const selector = options && ts.isObjectLiteralExpression(options) && options.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(source) === 'selector');
  if (!selector) throw Error('Missing EuiValueAccessor directive selector');
  const bridgeSource = parse('value-bridge.ts',bridge);
  const declaration = bridgeSource.statements.filter(ts.isVariableStatement).flatMap(n => [...n.declarationList.declarations]).find(n => n.name.getText(bridgeSource) === 'formTags');
  let array = declaration?.initializer;
  if (array && ts.isAsExpression(array)) array = array.expression;
  if (!array || !ts.isArrayLiteralExpression(array) || !array.elements.every(ts.isStringLiteralLike)) throw Error('Expected literal formTags registry');
  return { selectors: stringExpression(selector.initializer).split(',').map(s=>s.trim()), tags: array.elements.map(e=>e.text) };
}

/** Guard reviewed, intentional contracts, not evidence counts or WCAG compliance. */
export function checkAccessibilityReview(review, report, api, angular) {
  const issues = [];
  if (review.schemaVersion !== 1 || !review.components || typeof review.components !== 'object') return ['Invalid accessibility review schema'];
  const entries = Object.entries(review.components);
  const actual = new Map(report.components.map(c=>[c.tag,c]));
  for (const tag of actual.keys()) if (!Object.hasOwn(review.components,tag)) issues.push(`${tag}: missing review`);
  for (const [tag, row] of entries) {
    const c = actual.get(tag);
    if (!c) { issues.push(`${tag}: stale review`); continue; }
    if (!row || !kinds.has(row.kind) || !row.review?.trim() || !row.followUp?.trim()) { issues.push(`${tag}: incomplete review`); continue; }
    if (![undefined,'native','associated'].includes(row.form)) issues.push(`${tag}: invalid form ownership`);
    if ((c.formAssociated === 'true') !== (row.form === 'associated')) issues.push(`${tag}: form association changed`);
    const members = api.components[tag]?.members ?? {};
    for (const role of row.roles ?? []) if (!c.elements.some(e=>e.attrs.some(a=>a.name==='role' && a.value===role))) issues.push(`${tag}: reviewed JSX role missing: ${role}`);
    for (const element of row.native ?? []) if (!c.elements.some(e=>e.element===element && e.nativeSemanticElement)) issues.push(`${tag}: reviewed native element missing: ${element}`);
    if (row.form === 'associated') {
      if (c.internals?.length !== 1) issues.push(`${tag}: expected one @AttachInternals`);
      for (const name of ['name','form','required']) if (!members[`Prop:${name}`] || !/reflect:\s*true/.test(members[`Prop:${name}`])) issues.push(`${tag}: missing reflected ${name} property`);
      for (const name of ['formResetCallback','formDisabledCallback']) if (!c.calls.some(call=>call.kind==='form-member' && call.expression===name)) issues.push(`${tag}: missing ${name}`);
      if (!c.calls.some(call=>call.kind==='form-sync')) issues.push(`${tag}: missing compound submission sync`);
    }
    if (row.angular && (!row.form || !members['Event:valueChange'])) issues.push(`${tag}: Angular binding requires form ownership and valueChange`);
  }
  if (!same(actual.keys(), Object.keys(api.components))) issues.push('Accessibility and public API registration inventories differ');
  const tags = entries.filter(([,row])=>row?.angular).map(([tag])=>tag);
  if (!same(tags,angular.tags)) issues.push('Angular value bridge formTags differ from reviewed controls');
  if (!same(tags.flatMap(tag=>bindings.map(binding=>`${tag}[${binding}]`)),angular.selectors)) issues.push('Angular directive binding selectors differ from reviewed controls');
  return issues;
}

export function verifyAccessibility(root = rootPath) {
  const read = file=>readFileSync(join(root,file),'utf8');
  const review = JSON.parse(read('scripts/validation/accessibility-review.json'));
  const report = auditAccessibility(root);
  const angular = inspectAngularFormContract(read('angular-build/forms/src/value-accessor.ts'),read('angular-build/forms/src/value-bridge.ts'));
  const issues = checkAccessibilityReview(review,report,inventory(root),angular);
  if (issues.length) throw Error(`Accessibility contract review required:\n${issues.join('\n')}`);
  return { reviewed: report.components.length, formAssociated: report.summary.componentsWithFormAssociatedTrue,
    nativeFields: Object.values(review.components).filter(row=>row.form==='native').length, angular: angular.tags.length };
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const result = verifyAccessibility();
  console.log(`Reviewed source contracts retained: ${result.reviewed} registrations, ${result.formAssociated} form-associated controls, ${result.nativeFields} native field paths, ${result.angular} Angular controls. Not WCAG conformance.`);
}
