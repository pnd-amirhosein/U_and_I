import { test } from 'node:test';
import assert from 'node:assert/strict';
import { component, nodes, withClass } from '../helpers/component-source.mjs';
const key = (name, extra = {}) => ({ key: name, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...extra });
const panel = c => nodes(c.render(), withClass('snck'))[0].props;
const snackbar = () => { const c = component('snackbar', 'EUISnackbar'); c.hostEl.contains = () => false; return c; };
const color = () => component('color-picker', 'EUIColorPicker');

test('Dialogue defaults to a named inline group and preserves host ID, slots and explicit consumer roles', () => {
    const c = component('dialogue', 'EUIDialogue'); c.hostEl.attributes = [{name:'id',value:'panel'}];
    const tree = c.render(); const group = nodes(tree, withClass('dlg'))[0];
    assert.equal(group.props.role, 'group'); assert.equal(group.props['aria-modal'], undefined); assert.equal(group.props.id, undefined);
    assert.equal(group.props['aria-labelledby'], nodes(tree, withClass('header-value'))[0].props.id);
    assert.equal(nodes(tree, n => n.tag === 'slot').length, 2);
    assert.ok(nodes(tree, n => n.tag === 'eui-icon').every(n => n.props['aria-hidden'] === 'true'));
    c.nativeAttrs = {role:'dialog','aria-modal':'true','aria-label':'Custom'};
    assert.equal(nodes(c.render(), withClass('dlg'))[0].props.role, 'dialog');
    c.hostEl.getAttribute = name => name === 'role' ? 'dialog' : null;
    assert.equal(nodes(c.render(), withClass('dlg'))[0].props.role, undefined);
});

test('Snackbar live regions remain mounted and distinguish polite feedback from danger; hidden actions are inert', () => {
    const c = snackbar(); c.header = 'Saved'; c.message = 'All changes'; c.dismiss = true;
    const live = role => nodes(c.render(), n => n.props.role === role)[0].children[0];
    assert.equal(live('status'), ''); assert.equal(panel(c).inert, true); assert.equal(panel(c)['aria-hidden'], 'true');
    c.open = true; c.componentDidLoad(); assert.equal(live('status'), 'Saved. All changes'); assert.equal(live('alert'), ''); assert.equal(panel(c).inert, undefined);
    c.variant = 'danger'; assert.equal(live('alert'), 'Saved. All changes'); assert.equal(live('status'), '');
    c.open = false; assert.equal(live('alert'), '');
});

test('Snackbar timer pauses for pointer and keyboard focus, restarts on exit, emits once and cleans up', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const c = snackbar(); let hits = 0; c.dismissing = {emit: () => hits++}; c.open = true; c.awakeTime = 100;
    c.componentWillLoad(); t.mock.timers.tick(50); panel(c).onMouseEnter(); t.mock.timers.tick(200); assert.equal(hits, 0);
    panel(c).onFocusin({relatedTarget:null}); panel(c).onMouseLeave(); t.mock.timers.tick(200); assert.equal(hits, 0);
    panel(c).onFocusout({relatedTarget:null}); t.mock.timers.tick(99); assert.equal(hits, 0); t.mock.timers.tick(1); assert.equal(hits, 1);
    c.handleDismiss(); assert.equal(hits, 1); c.open = false; c.handleOpen(false); c.open = true; c.handleOpen(true); c.disconnectedCallback(); t.mock.timers.tick(200); assert.equal(hits, 1);
});

test('Snackbar persistent timing and focus restoration do not steal unrelated focus', () => {
    const c = snackbar(); c.open = true; c.awakeTime = 0; c.handleOpen(true); assert.equal(c.timeoutId, undefined);
    let restored = 0; const prior = {isConnected:true,closest:()=>null,matches:()=>false,focus:()=>restored++}; const action = {};
    c.hostEl.ownerDocument = {activeElement:action}; c.hostEl.contains = el => el === action;
    c.handleFocusIn({relatedTarget:prior}); c.open = false; c.handleOpen(false); assert.equal(restored, 1);
    c.open = true; c.handleFocusIn({relatedTarget:prior}); c.hostEl.ownerDocument.activeElement = prior; c.open = false; c.handleOpen(false); assert.equal(restored, 1);
});

test('Color Picker exposes keyboard actions, current color, expanded state and readonly copy', () => {
    const c = color(); c.mode = 'standard'; c.defaultValue = '#ABC'; c.componentWillLoad();
    const preview = () => nodes(c.render(), withClass('preview'))[0].props; const copy = () => nodes(c.render(), withClass('value'))[0].props;
    assert.equal(preview().role, 'button'); assert.match(preview()['aria-label'], /#AABBCC/); assert.equal(preview()['aria-expanded'], 'false');
    let keyboard; c.showPopup = value => {keyboard = value;}; preview().onKeyDown(key('Enter')); assert.equal(keyboard, true);
    c.expanded = true; assert.ok(preview()['aria-controls']); c.readonly = true; assert.equal(preview().tabindex, -1); assert.equal(copy().tabindex, 0);
    c.disabled = true; assert.equal(copy().tabindex, -1);
});

test('Color channel keyboard changes are bounded and synchronize draft without committing', () => {
    const c = color(); c.defaultValue = '#FF0000'; c.componentWillLoad(); c.hue = 359; c.saturation = 100; c.brightness = 100;
    c.handleHueKey(key('ArrowRight')); assert.equal(c.hue, 360); assert.equal(c.hex, '#FF0000');
    c.handleHueKey(key('Home')); assert.equal(c.hue, 0); c.handleHueKey(key('PageUp')); assert.equal(c.hue, 15);
    c.setChannel('saturation', -10); assert.equal(c.saturation, 0); c.setChannel('brightness', 200); assert.equal(c.brightness, 100); assert.equal(c.hex, '#FFFFFF');
    assert.equal(c.previousHex, '#FF0000'); c.disabled = true; c.handleHueKey(key('End')); assert.equal(c.hue, 15);
});

test('Color hex shorthand updates the draft, invalid text is marked and cannot be saved', () => {
    const c = color(); const attrs = new Map(); const field = {value:'#abc',setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),focus(){this.focused=true;}};
    c.handleHexInput({target:field}); assert.equal(c.hex, '#AABBCC'); field.value='#a'; c.handleHexInput({target:field}); assert.equal(attrs.get('aria-invalid'),'true');
    c.hexInputEl = {querySelector:()=>field}; c.changed = {emit(){assert.fail('invalid color committed');}}; c.confirmColor(); assert.equal(field.focused,true);
});

test('Color popup Escape discards draft and restores focus only from owned popup', () => {
    const c = color(); const active = {}; let restored = 0; let removed = 0;
    c.returnTarget = {isConnected:true,closest:()=>null,focus:()=>restored++}; c.popupEl = {ownerDocument:{activeElement:active},contains:el=>el===active,remove:()=>removed++};
    c.hex = '#FF0000'; c.expanded = true; const event = key('Escape'); c.popupKey(event);
    assert.equal(event.defaultPrevented,true); assert.equal(c.expanded,false); assert.equal(c.hex,'#000000'); assert.equal(restored,1); assert.equal(removed,1);
});
