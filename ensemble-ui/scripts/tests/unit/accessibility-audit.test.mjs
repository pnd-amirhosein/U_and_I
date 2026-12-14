import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { auditAccessibility, inspectAccessibilitySource, inspectAccessibilityStyles, inspectAngularSource } from '../../validation/audit-accessibility.mjs';
import { inventory } from '../../_shared/api-contracts.mjs';
import { root } from '../helpers/component-source.mjs';

test('accessibility inventory preserves explicit JSX semantics, spreads and forwarded keyboard events as evidence', () => {
    const text = `// <input role="ignored" />
@Component({tag:'eui-demo',shadow:true}) class Demo {
 @Prop() disabled = false;
 @Method() async setFocus() { this.field?.focus(); }
 render() { return <label htmlFor="field"><input id="field" {...attrs} onKeyDown={this.keyDown.emit} disabled={this.disabled} {...(bad ? {'aria-invalid':'true'} : {})}/><span role="button" tabIndex={0} onClick={this.act}/></label>; }
}`;
    const [r] = inspectAccessibilitySource('demo.tsx', text);
    assert.equal(r.tag, 'eui-demo'); assert.equal(r.line, 2); assert.equal(r.shadow, true);
    assert.deepEqual(r.elements.map(e => e.element), ['label','input','span']);
    assert.equal(r.elements[1].nativeSemanticElement, true);
    assert.deepEqual(r.elements[1].attrs.find(a => a.name === 'onKeyDown'), { name:'onKeyDown', value:'{this.keyDown.emit}', line:5 });
    assert.equal(r.elements[1].spreads[0], 'attrs');
    assert.equal(r.objectAttributes[0].name, 'aria-invalid');
    assert.equal(r.calls.find(c => c.kind === 'focus').target, 'this.field?.focus');
    assert.equal(r.methods[0].name, 'setFocus');
    assert.deepEqual(inspectAccessibilitySource('demo.tsx', text.replace(/\n/g, '\r\n')).map(c => c.elements), [r.elements]);
});

test('imperative menus, opaque HTML, event listeners and DOM attribute writes are inventoried separately', () => {
    const [r] = inspectAccessibilitySource('demo.tsx', `@Component({tag:'eui-demo'}) class Demo {
 @Listen('document:keydown') key() {}
 open() { const menu = document.createElement('ul'); const li = document.createElement('li'); li.onclick = () => this.select(); menu.setAttribute('role','listbox'); menu.setAttribute(dynamic, value); menu.addEventListener('keydown', this.key); menu.innerHTML = '<button>opaque</button>'; }
}`);
    assert.deepEqual(r.calls.filter(c => c.kind === 'create-element').map(c => c.argument), ['ul','li']);
    assert.deepEqual(r.calls.filter(c => c.kind === 'attribute-write').map(c => c.argument), ['role', null]);
    assert.equal(r.calls.find(c => c.kind === 'listener').argument, 'keydown');
    assert.equal(r.listeners[0].event,'document:keydown');
    assert.deepEqual(r.assignments.map(a => a.property), ['onclick','innerHTML']);
    assert.equal(r.elements.length, 0); // raw HTML is not JSX and cannot be claimed as parsed DOM
});

test('form hooks and Angular accessor identifiers are evidence, not a form compatibility assertion', () => {
    const [r] = inspectAccessibilitySource('demo.tsx', `@Component({tag:'eui-demo',formAssociated:true}) class Demo { internals = this.attachInternals(); formResetCallback() { this.internals.setFormValue(''); } }`);
    assert.equal(r.formAssociated,'true');
    assert.deepEqual(r.calls.filter(c => c.kind.startsWith('form-')).map(c => c.kind), ['form-member','form-api','form-api']);
    const a = inspectAngularSource('adapter.ts', `// ControlValueAccessor\nimport { NG_VALUE_ACCESSOR } from '@angular/forms'; const config = { valueAccessorConfigs: [] }; const text = 'writeValue';`);
    assert.deepEqual(a.evidence.map(e => e.identifier), ['NG_VALUE_ACCESSOR','valueAccessorConfigs']);
});

test('SCSS inventory tracks focus, suppressed outlines, visibility, motion and forced colors without matching comments', () => {
    const css = `// :focus { outline: none; }\n.demo { &:focus-visible { outline: 0; } .hidden { display: none; } }\n@media (prefers-reduced-motion: reduce) { .demo { transition:none; } }\n@media (forced-colors: active) { .demo { outline: 1px solid; } }`;
    const r = inspectAccessibilityStyles('demo.scss',css);
    assert.equal(r.focusRules.length,1); assert.equal(r.outlineSuppression.length,1);
    assert.deepEqual(r.outlineSuppression[0].context,['.demo','&:focus-visible']);
    assert.equal(r.hiddenRules.length,1); assert.equal(r.reducedMotion.length,1); assert.equal(r.forcedColors.length,1);
    assert.deepEqual(inspectAccessibilityStyles('demo.scss',css.replace(/\n/g,'\r\n')),r);
});

test('recursive audit reports newly registered nested components and rejects duplicate or unparseable registrations', t => {
    const dir = mkdtempSync(join(tmpdir(),'eui-a11y-'));
    t.after(() => rmSync(dir,{recursive:true,force:true}));
    const write = (file,text) => { const p = join(dir,file); mkdirSync(dirname(p),{recursive:true}); writeFileSync(p,text); };
    write('src/components/nested/demo.tsx',`@Component({tag:'eui-demo'}) class Demo { render(){ return <button/>; } }`);
    write('packages/core/theme/global.scss','body { color: red; }');
    write('angular-build/src/public-api.ts','export {};'); write('stencil.config.ts','export const config = {};');
    assert.equal(auditAccessibility(dir).summary.components,1);
    write('src/components/nested/second.tsx',`@Component({tag:'eui-demo'}) class Demo {}`);
    assert.throws(()=>auditAccessibility(dir),/Duplicate component/);
    assert.throws(()=>inspectAccessibilitySource('invalid.tsx','@Component({tag: name}) class Demo {}'),/Nonliteral component tag/);
    assert.throws(()=>inspectAccessibilitySource('invalid.tsx','class Demo { render( {'),/Cannot parse/);
});

test('real audit covers the API inventory, all shared calendar views and authored Angular entry; CLI is deterministic', () => {
    const report = auditAccessibility(root);
    assert.deepEqual(report.components.map(c=>c.tag).sort(),Object.keys(inventory(root).components).sort());
    assert.ok(report.components.some(c=>c.tag==='eui-month-card'));
    assert.ok(report.components.some(c=>c.tag==='eui-checkbox' && c.shadow));
    assert.ok(report.styles.some(s=>s.file.endsWith('/global.scss')));
    assert.ok(report.angular.some(a=>a.file==='stencil.config.ts'));
    assert.ok(report.angular.some(a=>a.file==='angular-build/forms/src/value-accessor.ts' && a.evidence.some(e=>e.identifier==='NG_VALUE_ACCESSOR')));
    assert.ok(report.angular.every(a=>!a.file.includes('/generated/')));
    const command = [join(root,'scripts/validation/audit-accessibility.mjs'),'--summary'];
    assert.deepEqual(JSON.parse(execFileSync(process.execPath,command,{cwd:tmpdir(),encoding:'utf8'})),report.summary);
    assert.deepEqual(auditAccessibility(root),report);
    const pkg = JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
    assert.equal(pkg.scripts['audit:accessibility'],'node scripts/validation/audit-accessibility.mjs');
    assert.ok(pkg.scripts['test:unit'].includes('scripts/tests/unit/accessibility-audit.test.mjs'));
});
