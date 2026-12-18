import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isEventInside } from '../../../packages/core/utils/helpers/events.ts';

const eventWithPath = (...path: EventTarget[]): Pick<Event, 'composedPath'> => ({
    composedPath: () => path,
});

test('recognizes a direct host click and a descendant click', () => {
    const host = new EventTarget();
    const child = new EventTarget();
    assert.equal(isEventInside(eventWithPath(host), host), true);
    assert.equal(isEventInside(eventWithPath(child, host), host), true);
});

test('recognizes a detached overlay and its descendants', () => {
    const host = new EventTarget();
    const overlay = new EventTarget();
    const item = new EventTarget();
    assert.equal(isEventInside(eventWithPath(item, overlay), host, overlay), true);
});

test('does not mistake another component or its counter for the owner', () => {
    const host = new EventTarget();
    const counter = new EventTarget();
    const unrelatedCounter = new EventTarget();
    assert.equal(isEventInside(eventWithPath(unrelatedCounter), host, counter), false);
    assert.equal(isEventInside(eventWithPath(new EventTarget(), counter, host), counter), true);
});

test('ignores missing boundaries and handles an empty event path', () => {
    const host = new EventTarget();
    assert.equal(isEventInside(eventWithPath(host), null, undefined, host), true);
    assert.equal(isEventInside(eventWithPath(host), null, undefined), false);
    assert.equal(isEventInside(eventWithPath(host)), false);
    assert.equal(isEventInside(eventWithPath(), host), false);
});

test('uses the composed path rather than a potentially retargeted event target', () => {
    const shadowHost = new EventTarget();
    const innerComponent = new EventTarget();
    const ev = { target: shadowHost, composedPath: () => [innerComponent, shadowHost] };
    assert.equal(isEventInside(ev, innerComponent), true);
});

test('reads the path once for multiple boundaries and does not mutate it', () => {
    const host = new EventTarget();
    const overlay = new EventTarget();
    const path = [overlay];
    let reads = 0;
    const event = { composedPath: () => { reads++; return path; } };
    assert.equal(isEventInside(event, host, overlay), true);
    assert.equal(reads, 1);
    assert.deepEqual(path, [overlay]);
});

test('works during real EventTarget dispatch and does not cancel the event', () => {
    const target = new EventTarget();
    const event = new Event('click', { cancelable: true });
    let inside = false;
    target.addEventListener('click', ev => { inside = isEventInside(ev, target); });
    assert.equal(target.dispatchEvent(event), true);
    assert.equal(inside, true);
    assert.equal(event.defaultPrevented, false);
    assert.equal(isEventInside(event, target), false);
});
