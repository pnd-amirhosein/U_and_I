import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CleanupScope } from '../../../packages/core/utils/helpers/lifecycle.ts';

test('clear aborts all listeners in a lifetime and is idempotent', () => {
    const scope = new CleanupScope();
    const target = new EventTarget();
    let count = 0;
    const signal = scope.signal;
    target.addEventListener('click', () => count++, { signal });
    target.addEventListener('move', () => count++, { signal });
    target.dispatchEvent(new Event('click'));
    scope.clear();
    scope.clear();
    target.dispatchEvent(new Event('click'));
    target.dispatchEvent(new Event('move'));
    assert.equal(count, 1);
    assert.equal(signal.aborted, true);
});

test('reset creates a fresh lifetime and disposes the old one', () => {
    const scope = new CleanupScope();
    const first = scope.signal;
    let disposed = 0;
    scope.add(() => disposed++);
    const second = scope.reset();
    assert.equal(first.aborted, true);
    assert.equal(second.aborted, false);
    assert.equal(second, scope.signal);
    assert.equal(disposed, 1);
    scope.clear();
    assert.equal(disposed, 1);
});

test('independent lifetimes do not cancel each other', () => {
    const a = new CleanupScope();
    const b = new CleanupScope();
    const first = a.signal;
    const second = b.signal;
    let disposed = false;
    b.add(() => { disposed = true; });
    a.clear();
    assert.equal(first.aborted, true);
    assert.equal(second.aborted, false);
    assert.equal(disposed, false);
    b.clear();
    assert.equal(disposed, true);
});

test('late external disposer is executed immediately instead of leaking', () => {
    const scope = new CleanupScope();
    const old = scope.signal;
    scope.reset();
    let count = 0;
    scope.add(() => count++, old);
    assert.equal(count, 1);
    scope.clear();
    assert.equal(count, 1);
});

test('obsolete async work cannot update a replacement lifetime', async () => {
    const scope = new CleanupScope();
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const signal = scope.signal;
    let writes = 0;
    const work = pending.then(() => { if (!signal.aborted) writes++; });
    scope.reset();
    finish();
    await work;
    assert.equal(writes, 0);
    assert.equal(scope.signal.aborted, false);
});

test('all external resources are disposed once, in reverse registration order', () => {
    const scope = new CleanupScope();
    const order: number[] = [];
    scope.add(() => order.push(1));
    scope.add(() => order.push(2));
    scope.clear();
    scope.clear();
    assert.deepEqual(order, [2, 1]);
});

test('cleanup attempts remaining resources even if a disposer throws', () => {
    const scope = new CleanupScope();
    const signal = scope.signal;
    let disposed = false;
    scope.add(() => { disposed = true; });
    scope.add(() => { throw new Error('fixture error'); });
    assert.throws(() => scope.clear(), AggregateError);
    assert.equal(disposed, true);
    assert.equal(signal.aborted, true);
    assert.doesNotThrow(() => scope.clear());
});

test('clears pending timeout through its registered disposer', async () => {
    const scope = new CleanupScope();
    let fired = false;
    const timer = setTimeout(() => { fired = true; }, 0);
    scope.add(() => clearTimeout(timer));
    scope.clear();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(fired, false);
});
