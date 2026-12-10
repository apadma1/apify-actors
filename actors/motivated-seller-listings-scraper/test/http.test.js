import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HttpClient, HttpError, isRetryable, backoffMs, mapLimit } from '../src/http.js';

const res = (status, body, headers = {}) => ({
    status,
    ok: status >= 200 && status < 300,
    url: 'https://x.test/',
    headers: { get: (k) => headers[k.toLowerCase()] ?? null },
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
});

function client(responses, opts = {}) {
    const sleeps = [];
    const c = new HttpClient({
        maxRequestsPerMinute: 100000,
        maxRetries: 3,
        fetchImpl: async () => {
            const r = responses.shift();
            if (r instanceof Error) throw r;
            return r;
        },
        sleepImpl: async (ms) => sleeps.push(ms),
        ...opts,
    });
    return { c, sleeps };
}

test('retries 503 and network errors, then succeeds', async () => {
    const { c } = client([res(503, 'busy'), new TypeError('fetch failed'), res(200, { ok: 1 })]);
    assert.deepEqual(await c.request('https://x.test/'), { ok: 1 });
    assert.equal(c.stats.retries, 2);
    assert.equal(c.stats.requests, 3);
});

test('honours Retry-After on 429 (rate limited)', async () => {
    const { c, sleeps } = client([res(429, 'slow down', { 'retry-after': '7' }), res(200, { ok: 1 })]);
    assert.deepEqual(await c.request('https://x.test/'), { ok: 1 });
    assert.ok(sleeps.includes(7000));
    assert.equal(c.stats.blocked, 1);
});

test('403 without a proxy fails fast (no pointless retries on the same IP)', async () => {
    const { c } = client([res(403, '<html>Request blocked</html>'), res(200, {})]);
    await assert.rejects(c.request('https://x.test/'), (e) => e instanceof HttpError && e.status === 403 && /blocked/.test(e.body));
    assert.equal(c.stats.requests, 1);
    assert.equal(c.stats.failures, 1);
});

test('403 with a proxy is retried on a new IP', async () => {
    const proxy = { newUrl: async () => undefined }; // undefined URL → no agent, but proxy is "configured"
    const { c } = client([res(403, 'blocked'), res(200, { ok: 1 })], { proxyConfiguration: proxy });
    assert.deepEqual(await c.request('https://x.test/'), { ok: 1 });
});

test('gives up after maxRetries and rethrows the last error', async () => {
    const { c } = client([res(500, 'a'), res(502, 'b'), res(503, 'c'), res(504, 'd')]);
    await assert.rejects(c.request('https://x.test/'), /HTTP 504/);
    assert.equal(c.stats.requests, 4);
});

test('200 with a non-JSON body (maintenance page) is retried', async () => {
    const { c } = client([res(200, '<html>maintenance</html>'), res(200, { ok: 2 })]);
    assert.deepEqual(await c.request('https://x.test/'), { ok: 2 });
});

test('400 is not retried and keeps the response body for diagnostics', async () => {
    const { c } = client([res(400, { errors: [{ message: 'bad' }] })]);
    await assert.rejects(c.request('https://x.test/'), (e) => e.status === 400 && e.body.includes('bad'));
    assert.equal(c.stats.requests, 1);
});

test('isRetryable / backoffMs helpers', () => {
    const e403 = Object.assign(new HttpError('x', { status: 403 }), { retryable: false });
    assert.equal(isRetryable(e403), false);
    assert.equal(isRetryable(e403, { hasProxy: true }), true);
    assert.equal(isRetryable(new Error('socket hang up')), true);
    assert.equal(
        backoffMs(1, undefined, () => 0),
        1000,
    );
    assert.equal(
        backoffMs(3, undefined, () => 0),
        4000,
    );
    assert.equal(
        backoffMs(10, undefined, () => 0),
        30000,
    );
    assert.equal(backoffMs(2, 1234), 1234);
});

test('mapLimit preserves order and caps concurrency', async () => {
    let active = 0;
    let peak = 0;
    const out = await mapLimit([1, 2, 3, 4, 5], 2, async (x) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return x * 2;
    });
    assert.deepEqual(out, [2, 4, 6, 8, 10]);
    assert.equal(peak, 2);
});
