import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { component, nodes, withClass, evaluateSource, root } from '../helpers/component-source.mjs';

const { evaluateTextValidation, resolveValidationAlert } = evaluateSource(
    resolve(root, 'packages/core/utils/helpers/validation.ts'),
    id => assert.fail(`Unexpected runtime dependency: ${id}`),
);
const danger = Object.freeze({ type: 'danger', message: 'Configured error' });
const success = Object.freeze({ type: 'success', message: 'Configured success' });

test('validation result retains boolean, message and empty-message semantics', () => {
    assert.deepEqual(evaluateTextValidation('ok'), { valid: true });
    assert.deepEqual(evaluateTextValidation(' ', { required: true }), { valid: false });
    assert.deepEqual(evaluateTextValidation('x', { custom: () => 'Custom' }), { valid: false, message: 'Custom' });
    assert.deepEqual(evaluateTextValidation('x', { custom: () => '' }), { valid: false, message: '' });
    assert.deepEqual(evaluateTextValidation('x', { custom: () => false }), { valid: false });
});

test('external invalid and error text precedence do not change local results or alerts', () => {
    const valid = Object.freeze({ valid: true });
    const failed = Object.freeze({ valid: false, message: 'Custom' });
    assert.deepEqual(resolveValidationAlert(failed, danger, false, undefined, true), { type: 'danger', message: 'Custom' });
    assert.deepEqual(resolveValidationAlert(failed, danger, true, 'External', true), { type: 'danger', message: 'External' });
    assert.deepEqual(resolveValidationAlert(valid, danger, true, '', true), { type: 'danger', message: '' });
    assert.deepEqual(resolveValidationAlert(valid, danger, true, undefined, false), danger);
    assert.equal(resolveValidationAlert(valid, success, false, 'Ignored', true), success);
    assert.equal(resolveValidationAlert(failed, success, false, undefined, false), undefined);
    assert.deepEqual(resolveValidationAlert({ valid: false }, success, false, undefined, true), { type: 'danger', message: "There's an error!" });
    assert.deepEqual(failed, { valid: false, message: 'Custom' });
    assert.deepEqual(danger, { type: 'danger', message: 'Configured error' });
});

for (const [folder, name] of [['input', 'EUIInput'], ['textarea', 'EUITextarea']]) {
    const fixture = () => {
        const control = component(folder, name);
        const values = [], legacy = [], blurs = [];
        control.valueChange = { emit: v => values.push(v) };
        control.change = { emit: v => legacy.push(v) };
        control.hostEl.dispatchEvent = e => { blurs.push(e); return true; };
        return { control, values, legacy, blurs };
    };
    const native = control => nodes(control.render(), n => n.tag === folder)[0];
    const feedback = control => nodes(control.render(), withClass('alert-text')).map(n => n.children[0]);
    const hasDanger = control => nodes(control.render(), n => withClass(folder)(n) && withClass('danger')(n)).length === 1;
    const input = (control, value) => control.onInput({ target: { value } });
    const assign = (control, value) => { control.value = value; control.valueChanged(value); };

    test(`${folder}: initial validation and rule replacement are silent`, () => {
        const { control, values, legacy } = fixture();
        control.validation = { required: true };
        control.alert = danger;
        control.componentWillLoad();
        assert.deepEqual(feedback(control), ['Configured error']);
        assert.equal(native(control).props['aria-invalid'], 'true');
        control.validation = { minLength: 0 }; control.updateValidation();
        assert.deepEqual(feedback(control), []);
        assert.equal(native(control).props['aria-invalid'], undefined);
        control.validation = { minLength: 2 }; control.updateValidation();
        assert.equal(hasDanger(control), true);
        assign(control, 'ok'); assert.equal(hasDanger(control), false);
        assert.deepEqual(values, []); assert.deepEqual(legacy, []);
    });

    test(`${folder}: custom errors never mutate alert; success and configured error recover`, () => {
        const { control, values } = fixture();
        control.alert = success;
        control.validation = { required: true, custom: value => value === 'ok' || 'Custom error' };
        control.defaultValue = 'ok'; control.componentWillLoad();
        assert.deepEqual(feedback(control), ['Configured success']);
        input(control, 'wrong'); assert.deepEqual(feedback(control), ['Custom error']);
        assert.equal(control.alert, success);
        input(control, 'ok'); assert.deepEqual(feedback(control), ['Configured success']);
        control.alert = danger;
        input(control, 'wrong'); assert.deepEqual(feedback(control), ['Custom error']);
        control.resetInput(); assert.deepEqual(feedback(control), ['Configured error']);
        assert.equal(control.alert, danger);
        assert.deepEqual(values, ['wrong', 'ok', 'wrong', '']);
    });

    test(`${folder}: external error is immediate and cannot erase local validation`, () => {
        const { control, values } = fixture();
        control.validation = { required: true };
        control.alert = danger; control.componentWillLoad();
        control.invalid = true; control.errorMessage = 'Server error';
        assert.deepEqual(feedback(control), ['Server error']);
        control.errorMessage = ''; assert.deepEqual(feedback(control), []);
        assert.equal(hasDanger(control), true); assert.equal(native(control).props['aria-invalid'], 'true');
        control.errorMessage = undefined; control.invalid = false;
        assert.deepEqual(feedback(control), ['Configured error']);
        assign(control, 'valid'); control.invalid = true;
        assert.deepEqual(feedback(control), ['Configured error']);
        control.invalid = false; assert.deepEqual(feedback(control), []);
        assert.deepEqual(values, []);
    });

    test(`${folder}: blur display defers local feedback but not external errors`, () => {
        const { control, values, blurs } = fixture();
        control.validationDisplay = 'blur'; control.validation = { required: true }; control.alert = danger;
        control.componentWillLoad();
        assert.deepEqual(control.validationResult, { valid: false });
        assert.deepEqual(feedback(control), []);
        input(control, ' '); assert.equal(hasDanger(control), false);
        control.invalid = true; control.errorMessage = 'External'; assert.deepEqual(feedback(control), ['External']);
        control.invalid = false; control.errorMessage = undefined; assert.deepEqual(feedback(control), []);
        control.disabled = true; native(control).props.onBlur({ type: 'blur' }); assert.equal(hasDanger(control), false);
        control.disabled = false; const event = { type: 'blur' }; native(control).props.onBlur(event);
        assert.equal(blurs.length, 2); assert.equal(blurs[1].detail, event); assert.equal(blurs[1].bubbles, true);
        assert.deepEqual(feedback(control), ['Configured error']);
        input(control, 'ok'); assert.deepEqual(feedback(control), []);
        input(control, ''); assert.deepEqual(feedback(control), ['Configured error']);
        assert.deepEqual(values, [' ', 'ok', '']);
    });

    test(`${folder}: validation follows accepted controlled values, including synchronous parent acceptance`, async () => {
        const { control, values } = fixture();
        control.valueMode = 'controlled'; control.value = 'ok'; control.validation = { minLength: 2 };
        control.componentWillLoad();
        const target = { value: 'x' }; control.onInput({ target }); await Promise.resolve();
        assert.equal(target.value, 'ok'); assert.equal(control.validationResult.valid, true);
        control.resetInput(); assert.equal(control.validationResult.valid, true);
        control.valueChange.emit = v => { values.push(v); assign(control, v); };
        input(control, 'x'); assert.equal(control.validationResult.valid, false);
        assign(control, 'ok'); assert.equal(control.validationResult.valid, true);
        assert.deepEqual(values, ['x', '', 'x']);
    });

    test(`${folder}: local edits validate once even when the value watcher runs synchronously`, () => {
        const { control, values, legacy } = fixture();
        let calls = 0, current = control.value;
        Object.defineProperty(control, 'value', { get: () => current, set: value => {
            if (value !== current) { current = value; control.valueChanged(value); }
        }});
        control.validation = { custom: v => { calls++; return v !== '2'; } };
        control.defaultValue = '1'; control.componentWillLoad(); assert.equal(calls, 1);
        control.increment(); assert.equal(calls, 2); assert.equal(hasDanger(control), true);
        control.decrement(); assert.equal(calls, 3); assert.equal(hasDanger(control), false);
        input(control, '3'); assert.equal(calls, 4);
        control.resetInput(); assert.equal(calls, 5);
        control.disabled = true; input(control, '2'); control.increment(); control.resetInput(); assert.equal(calls, 5);
        control.value = '2'; assert.equal(calls, 6); assert.equal(hasDanger(control), true);
        assert.deepEqual(values, ['2', '1', '3', '']); assert.deepEqual(legacy, [{ value: '2' }, { value: '1' }]);
    });

    test(`${folder}: validation props are not forwarded and explicit native ARIA stays intact when valid`, () => {
        const { control } = fixture();
        control.hostEl.attributes = ['invalid', 'error-message', 'validation-display', 'validation'].map(name => ({ name, value: 'test' }));
        control.nativeAttrs = { 'aria-invalid': 'grammar', 'aria-label': 'Field', name: 'field' };
        control.componentWillLoad();
        const attrs = native(control).props;
        for (const name of ['invalid', 'error-message', 'validation-display', 'validation']) assert.equal(name in attrs, false);
        assert.equal(attrs['aria-invalid'], 'grammar'); assert.equal(attrs['aria-label'], 'Field'); assert.equal(attrs.name, 'field');
        control.invalid = true; assert.equal(native(control).props['aria-invalid'], 'true');
        control.invalid = false; assert.equal(native(control).props['aria-invalid'], 'grammar');
    });
}
