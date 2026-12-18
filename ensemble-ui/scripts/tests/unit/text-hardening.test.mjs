import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes } from '../helpers/component-source.mjs';

const tick = () => Promise.resolve();
for (const [tag, className] of [['input', 'EUIInput'], ['textarea', 'EUITextarea']]) {
    function fixture({ controlled = false, value = 'seed', editor = false } = {}) {
        const c = component(tag, className);
        c.hostEl.getAttribute = name => editor && name === 'data-eui-form-editor' ? 'true' : null;
        c.hostEl.dispatchEvent = () => true;
        c.value = value;
        c.valueMode = controlled ? 'controlled' : 'uncontrolled';
        const changes = [], validated = [], clears = [];
        const native = { value, willValidate: true, validity: { valid: true }, validationMessage: '', setCustomValidity(message) { this.customMessage = message; } };
        c.inputEl = native;
        c.valueChange = { emit: value => changes.push(value) };
        c.clear = { emit: value => clears.push(value) };
        c.validation = { custom: value => { validated.push(value); return true; } };
        c.componentWillLoad();
        const props = () => nodes(c.render(), n => n.tag === tag)[0].props;
        const start = () => props().onCompositionstart({ target: native });
        const edit = (value, isComposing = false) => { native.value = value; props().onInput({ target: native, isComposing }); };
        const finish = () => props().onCompositionend({ target: native });
        const nextEdit = () => props().onBeforeinput({ inputType: 'insertText', isComposing: false });
        const external = value => { c.value = value; c.valueChanged(value); };
        return { c, native, changes, validated, clears, props, start, edit, finish, nextEdit, external };
    }

    test(`${tag}: render reconciliation restores a stale controlled native value silently`, () => {
        const f = fixture({ controlled: true, value: 'initial' });
        f.native.value = 'draft';
        f.native.defaultValue = 'initial';
        f.c.syncNativeForm();
        assert.equal(f.native.value, 'initial');
        assert.equal(f.native.defaultValue, 'initial');
        assert.deepEqual(f.changes, []);
        assert.deepEqual(f.clears, []);
        assert.deepEqual(f.validated, ['initial']);

        f.start(); f.edit('composing', true);
        f.c.syncNativeForm();
        assert.equal(f.native.value, 'composing');
        assert.deepEqual(f.changes, []);

        const editor = fixture({ editor: true });
        editor.native.value = 'native draft';
        editor.c.syncNativeForm();
        assert.equal(editor.native.value, 'native draft');

        if (tag === 'input') {
            const number = fixture({ controlled: true, value: '12' });
            number.c.type = 'number';
            number.native.validity.badInput = true;
            number.edit('');
            number.c.syncNativeForm();
            assert.equal(number.native.value, '');
            assert.deepEqual(number.changes, []);
        }
    });

    test(`${tag}: IME drafts are not canonical edits or validation requests; final composition commits once`, async () => {
        const f = fixture();
        f.start(); f.edit('س', true); f.edit('سل', true);
        assert.equal(f.c.value, 'seed'); assert.deepEqual(f.validated, ['seed']); assert.deepEqual(f.changes, []);
        assert.equal(f.props().value, 'سل', 'rerender preserves native draft');
        f.c.syncNativeForm(); assert.equal(f.native.defaultValue, undefined, 'render must not reset the active draft');
        f.edit('سلام', false); // browsers that send final input before compositionend
        f.finish();
        f.edit('سلام'); // browsers that also send a final input after compositionend
        assert.equal(f.c.value, 'سلام'); assert.deepEqual(f.changes, ['سلام']); assert.deepEqual(f.validated, ['seed', 'سلام']);
        await tick(); assert.equal(f.native.value, 'سلام');
    });

    test(`${tag}: controlled IME accepts/rejects once and a genuine next edit is not suppressed`, async () => {
        const f = fixture({ controlled: true });
        f.start(); f.edit('你好', true); await tick(); assert.equal(f.native.value, '你好');
        f.finish(); f.edit('你好'); await tick(); assert.equal(f.native.value, 'seed'); assert.deepEqual(f.changes, ['你好']);
        f.nextEdit(); f.edit('你好'); await tick(); assert.deepEqual(f.changes, ['你好', '你好']);
        f.c.valueChange.emit = v => { f.changes.push(v); f.external(v); };
        f.start(); f.edit('accepted', true); f.finish(); f.edit('accepted'); await tick();
        assert.equal(f.native.value, 'accepted'); assert.equal(f.c.value, 'accepted'); assert.deepEqual(f.changes, ['你好', '你好', 'accepted']);
    });

    test(`${tag}: new composition is protected from an older controlled reconciliation`, async () => {
        const f = fixture({ controlled: true });
        f.edit('rejected'); f.start(); f.edit('draft', true); await tick();
        assert.equal(f.native.value, 'draft'); assert.deepEqual(f.changes, ['rejected']);
        f.finish(); await tick(); assert.equal(f.native.value, 'seed');
    });

    test(`${tag}: parent writes, explicit clear and locks supersede unfinished composition`, async () => {
        const f = fixture({ controlled: true });
        f.start(); f.edit('draft', true); f.external('parent'); f.edit('stale', true); f.finish();
        assert.equal(f.native.value, 'parent'); assert.deepEqual(f.changes, []);
        f.start(); f.edit('draft', true); f.c.disabled = true; f.c.syncNativeValidity();
        f.edit('stale', true); f.finish(); assert.equal(f.native.value, 'parent'); assert.deepEqual(f.changes, []);
        f.c.disabled = false; f.external(''); f.start(); f.edit('draft', true); await f.c.clearValue();
        f.edit('stale', true); f.finish(); assert.equal(f.native.value, ''); assert.deepEqual(f.changes, []); assert.equal(f.clears.length, 1);
    });

    test(`${tag}: blur fallback completes composition; compound editors preserve native input behavior`, () => {
        const f = fixture(); f.start(); f.edit('final', true); f.props().onBlur({ target: f.native });
        f.finish(); assert.deepEqual(f.changes, ['final']); assert.equal(f.c.validationBlurred, true);
        const g = fixture({ editor: true }); g.start(); g.edit('query', true); g.finish();
        assert.deepEqual(g.changes, ['query']); assert.equal(g.c.value, 'query');
    });

    test(`${tag}: programmatic validation observes native validity without emitting events or replacing custom errors`, async () => {
        const f = fixture();
        f.native.validity.valid = false; f.native.validationMessage = 'Native constraint failed';
        assert.deepEqual(await f.c.validate(), { valid: false, message: 'Native constraint failed' });
        f.c.invalid = true; f.c.errorMessage = 'Application error';
        assert.deepEqual(await f.c.validate(), { valid: false, message: 'Application error' });
        f.c.invalid = false; f.native.validity.valid = true; assert.deepEqual(await f.c.validate(), { valid: true });
        f.native.validity.valid = false; f.native.willValidate = false; assert.deepEqual(await f.c.validate(), { valid: true });
        assert.deepEqual(f.changes, []); assert.deepEqual(f.clears, []);
    });

    test(`${tag}: native boolean attributes use presence semantics without changing explicit overrides`, () => {
        const f = fixture();
        f.c.hostEl.attributes = [{name: 'required', value: ''}, {name: 'autofocus', value: ''}, {name: 'maxlength', value: '20'}];
        assert.equal(f.props().required, true); assert.equal(f.props().autofocus, true); assert.equal(f.props().maxlength, '20');
        f.c.nativeAttrs = { REQUIRED: false, autofocus: null, multiple: '' };
        assert.equal(f.props().required, false); assert.equal(f.props().autofocus, false); assert.equal(f.props().multiple, true);
        f.c.hostEl.attributes = []; f.c.nativeAttrs = undefined;
        assert.equal(f.props().required, undefined);
    });

    test(`${tag}: reset and disconnect invalidate pending composition and deferred reconciliation`, async () => {
        const f = fixture({ controlled: true });
        let reset;
        f.c.nativeReset.sync = (_, callback) => { reset = callback; };
        f.c.syncNativeForm(); f.start(); f.edit('draft', true); reset();
        f.edit('stale', true); f.finish(); assert.equal(f.native.value, 'seed'); assert.deepEqual(f.changes, []);
        f.nextEdit(); f.edit('rejected'); f.c.disconnectedCallback();
        f.native.value = 'detached'; await tick(); assert.equal(f.native.value, 'detached');
        assert.deepEqual(f.changes, ['rejected']);
    });

    if (tag === 'input') test('number Input: incomplete native edits are not mistaken for a clear; blur and step recover', async () => {
        const f = fixture({ value: '12' }); f.c.type = 'number';
        f.native.validity = { valid: false, badInput: true }; f.native.validationMessage = 'Enter a number';
        f.edit(''); assert.equal(f.c.value, '12'); assert.equal(f.props().value, ''); assert.deepEqual(f.changes, []);
        assert.deepEqual(await f.c.validate(), { valid: false, message: 'Enter a number' });
        f.props().onBlur({ target: f.native }); assert.equal(f.native.value, '12');
        f.native.validity = { valid: true, badInput: false }; f.edit('13'); assert.deepEqual(f.changes, ['13']);
        f.native.validity = { valid: false, badInput: true }; f.edit(''); f.c.increment();
        assert.equal(f.c.value, '14'); assert.deepEqual(f.changes, ['13', '14']);
        f.native.validity = { valid: true, badInput: false }; f.edit(''); assert.deepEqual(f.changes, ['13', '14', '']);
    });

    if (tag === 'textarea') test('Textarea: CRLF and lone CR share the native LF comparison, validation and reset domain', () => {
        const f = fixture({ controlled: true, value: 'one\r\ntwo\rthree' });
        assert.equal(f.native.value, 'one\ntwo\nthree'); assert.equal(f.c.value, 'one\r\ntwo\rthree');
        assert.deepEqual(f.validated, ['one\ntwo\nthree']); assert.equal(f.c.formInitial, 'one\ntwo\nthree');
        f.edit('one\ntwo\nthree'); assert.deepEqual(f.changes, []);
        f.c.validation = { maxLength: 13 }; f.c.updateValidation(); assert.equal(f.c.validationResult.valid, true);
        const g = fixture(); g.c.defaultValue = 'a\r\nb\rc'; g.c.componentWillLoad(); assert.equal(g.c.value, 'a\nb\nc'); assert.equal(g.c.formInitial, 'a\nb\nc');
    });
}

test('Input type watcher retains draft cleanup and is not an unused private member', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('../../../src/components/input/input.tsx',import.meta.url),'utf8');
    assert.match(source, /@Watch\('type'\)\s+protected onTypeChanged\(/);
    const c=component('input','EUIInput');c.value='12';c.inputEl={value:''};c.numberDraft=true;c.composition.start('12');
    c.onTypeChanged();assert.equal(c.numberDraft,false);assert.equal(c.inputEl.value,'12');assert.equal(c.composition.drafting,false);
    assert.equal(c.composition.finish('old'),false);
});

test('Input search editor preserves unfinished native IME drafts while legacy compound fields keep their contract',()=>{
    const c=component('input','EUIInput');c.value='seed';c.inputEl={value:'draft'};
    c.hostEl.getAttribute=name=>['data-eui-search-editor','data-eui-form-editor'].includes(name)?'true':null;
    const events=[];c.valueChange={emit:v=>events.push(v)};c.componentWillLoad();
    const props=()=>nodes(c.render(),n=>n.tag==='input')[0].props;
    props().onCompositionstart({target:c.inputEl});c.inputEl.value='draft';props().onInput({target:c.inputEl,isComposing:true});
    assert.equal(c.value,'seed');assert.equal(props().value,'draft');assert.deepEqual(events,[]);
    props().onCompositionend({target:c.inputEl});assert.equal(c.value,'draft');assert.deepEqual(events,['draft']);
});
