import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    diffListing,
    mergeState,
    historyToOutput,
    monitorDecision,
    trackMonitorListing,
    shouldPersistMonitorState,
} from '../src/monitor.js';

const T1 = '2026-12-01T00:00:00.000Z';
const T2 = '2026-12-08T00:00:00.000Z';

test('first sighting is "new" and starts a price history', () => {
    const d = diffListing(undefined, 200000, T1);
    assert.equal(d.changeType, 'new');
    assert.deepEqual(d.entry, [200000, T1, [[T1, 200000]]]);
});

test('lower price is a "price_cut" with previousPrice and appended history', () => {
    const prev = diffListing(undefined, 200000, T1).entry;
    const d = diffListing(prev, 185000, T2);
    assert.equal(d.changeType, 'price_cut');
    assert.equal(d.previousPrice, 200000);
    assert.deepEqual(historyToOutput(d.entry[2]), [
        { date: T1, price: 200000 },
        { date: T2, price: 185000 },
    ]);
    assert.equal(d.entry[1], T1, 'firstSeen is preserved');
});

test('unchanged or higher price is not emitted, but a raise is recorded', () => {
    const prev = [200000, T1, [[T1, 200000]]];
    assert.equal(diffListing(prev, 200000, T2).changeType, null);
    const up = diffListing(prev, 210000, T2);
    assert.equal(up.changeType, null);
    assert.equal(up.entry[0], 210000);
    assert.equal(up.entry[2].length, 2);
    const unknown = diffListing(prev, null, T2);
    assert.equal(unknown.changeType, null);
    assert.equal(unknown.entry[0], 200000);
});

test('history is capped at 20 points', () => {
    let e = [100, T1, []];
    for (let i = 0; i < 30; i++) e = diffListing(e, 100 - i - 1, T2).entry;
    assert.equal(e[2].length, 20);
});

test('monitor decisions: filters and caps are not remembered, returned listings are', () => {
    const prev = [200000, T1, [[T1, 200000]]];
    const same = diffListing(prev, 200000, T2);
    const cut = diffListing(prev, 180000, T2);
    const fresh = diffListing(undefined, 90000, T2);

    assert.deepEqual(monitorDecision({ diff: fresh, reject: 'score', overCap: false }), { emit: false, mode: 'keep' });
    assert.deepEqual(monitorDecision({ diff: fresh, reject: null, overCap: false }), { emit: true, mode: 'update' });
    assert.deepEqual(monitorDecision({ diff: fresh, reject: null, overCap: true }), { emit: false, mode: 'keep' });
    assert.deepEqual(monitorDecision({ diff: same, reject: null, overCap: true }), { emit: false, mode: 'update' });
    assert.deepEqual(monitorDecision({ diff: cut, reject: null, overCap: false }), { emit: true, mode: 'update' });
    assert.deepEqual(monitorDecision({ diff: cut, reject: 'score', overCap: false }), { emit: false, mode: 'keep' });
    assert.deepEqual(monitorDecision({ diff: null, reject: null, overCap: true }), { emit: false, mode: 'keep' });
});

test('trackMonitorListing leaves unseen listings out and keeps an old snapshot on skip', () => {
    const updates = {};
    const prev = {};
    trackMonitorListing(updates, prev, 'new-skip', [90000, T2, []], 'keep');
    assert.deepEqual(updates, {});

    prev.seen = [200000, T1, [[T1, 200000]]];
    updates.seen = ['tentative new price'];
    trackMonitorListing(updates, prev, 'seen', [180000, T1, []], 'keep');
    assert.deepEqual(updates.seen, prev.seen);

    const next = diffListing(prev.seen, 180000, T2).entry;
    trackMonitorListing(updates, prev, 'seen', next, 'update');
    assert.equal(updates.seen, next);
    trackMonitorListing(updates, null, 'seen', next, 'update');
    assert.equal(Object.keys(updates).length, 1);
});

test('monitor state is saved when a cap stops the run, and not for a location that never started', () => {
    assert.equal(shouldPersistMonitorState('ok'), true);
    assert.equal(shouldPersistMonitorState('failed'), true);
    assert.equal(shouldPersistMonitorState('not-started'), false);
    assert.equal(shouldPersistMonitorState('invalid'), false);
});

test('mergeState: updates win and the size cap is enforced', () => {
    assert.deepEqual(mergeState({ a: 1, b: 2 }, { b: 3, c: 4 }), { b: 3, c: 4, a: 1 });
    const big = Object.fromEntries(Array.from({ length: 10 }, (_, i) => ['old' + i, i]));
    const m = mergeState(big, { n1: 1, n2: 2 }, 5);
    assert.equal(Object.keys(m).length, 5);
    assert.ok('n1' in m && 'n2' in m);
    assert.deepEqual(mergeState(undefined, undefined), {});
});
