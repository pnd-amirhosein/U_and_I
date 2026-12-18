import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inspectComponents, inventory, compareContracts } from '../../_shared/api-contracts.mjs';

const baseline = JSON.parse(readFileSync(new URL('../../validation/api-baseline.json', import.meta.url), 'utf8'));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const copy = () => structuredClone(baseline);
const fixture = body => inspectComponents('fixture.tsx', `@Component({ tag: 'eui-fixture' }) class Fixture { ${body} }`)[0][1];

test('current source preserves all approved component and package declarations', () => {
  assert.deepEqual(compareContracts(baseline, inventory(root)), []);
});
test('additive component, member, slot, event and package contracts are permitted', () => {
  const next = copy();
  next.components['eui-new'] = { members: {}, slots: [], customEvents: [] };
  next.components['eui-input'].members['Prop:extra'] = '@Prop() extra?: string;';
  next.components['eui-input'].slots.push('extra');
  next.components['eui-input'].customEvents.push('extra');
  next.exports['./new'] = './new.js';
  next.sharedTypes['types.ts:Extra'] = 'export type Extra = string;';
  assert.deepEqual(compareContracts(baseline, next), []);
});
test('removed component and existing member names are reported', () => {
  const next = copy();
  delete next.components['eui-button'];
  delete next.components['eui-input'].members['Prop:value'];
  delete next.components['eui-input'].members['Event:clear'];
  delete next.components['eui-input'].members['Method:clearValue'];
  assert.deepEqual(compareContracts(baseline, next), [
    'eui-button: removed', 'eui-input Event:clear: removed', 'eui-input Method:clearValue: removed', 'eui-input Prop:value: removed',
  ]);
});
test('decorator options, prop types/defaults and event payloads are detected', () => {
  const a = fixture(`@Prop({ attribute: 'old-name', mutable: true }) value: string = 'a'; @Event({ bubbles: true }) change: EventEmitter<string>;`);
  for (const change of [
    `@Prop({ attribute: 'new-name', mutable: true }) value: string = 'a';`,
    `@Prop({ attribute: 'old-name', mutable: false }) value: string = 'a';`,
    `@Prop({ attribute: 'old-name', mutable: true }) value: number = 1;`,
    `@Prop({ attribute: 'old-name', mutable: true }) value: string = 'b';`,
  ]) assert.notEqual(fixture(change).members['Prop:value'], a.members['Prop:value']);
  assert.notEqual(fixture('@Event({ bubbles: false }) change: EventEmitter<string>;').members['Event:change'], a.members['Event:change']);
  assert.notEqual(fixture('@Event({ bubbles: true }) change: EventEmitter<number>;').members['Event:change'], a.members['Event:change']);
});
test('method implementation changes do not invalidate the public signature', () => {
  const a = fixture('@Method() async open(): Promise<void> { this.first(); }');
  const b = fixture('/** New documentation. */ @Method() async open(): Promise<void> { this.second(); }');
  assert.deepEqual(a, b);
  assert.notEqual(a.members['Method:open'], fixture('@Method() async open(force: boolean): Promise<void> {}').members['Method:open']);
  assert.notEqual(a.members['Method:open'], fixture('@Method() async open(): Promise<boolean> { return true; }').members['Method:open']);
});
test('named/default slots and explicit custom event names are inventoried and protected', () => {
  const a = fixture(`render() { return <div><slot/><slot name="body"/><slot name="body"/></div>; } fire() { new CustomEvent('legacy'); }`);
  assert.deepEqual(a.slots, ['(default)', 'body']);
  assert.deepEqual(a.customEvents, ['legacy']);
  const prev = { ...baseline, components: { 'eui-fixture': a } };
  const next = { ...prev, components: { 'eui-fixture': fixture('render() { return <slot/>; }') } };
  assert.deepEqual(compareContracts(prev, next), ['eui-fixture slots:body: removed', 'eui-fixture customEvents:legacy: removed']);
});
test('shared type changes and package export removal or target changes require review', () => {
  const next = copy();
  delete next.sharedTypes['types.ts:CheckboxValue'];
  next.sharedTypes['types.ts:TabData'] = 'export interface TabData {}';
  delete next.exports['./angular'];
  next.exports['./react'].import = './other.js';
  next.entryFields.main = './other.cjs';
  assert.deepEqual(compareContracts(baseline, next), [
    'Shared type types.ts:CheckboxValue: removed', 'Shared type types.ts:TabData: changed',
    'Package field main: changed', 'Package export ./react: changed', 'Package export ./angular: removed',
  ]);
});
test('conditional export ordering changes require review', () => {
  const next = copy();
  next.exports['.'] = Object.fromEntries(Object.entries(next.exports['.']).reverse());
  assert.deepEqual(compareContracts(baseline, next), ['Package export .: changed']);
});
test('malformed component source fails closed', () => {
  assert.throws(() => inspectComponents('invalid.tsx', '@Component({ tag: '), /Cannot parse API source/);
});
