import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSearchQuery, parseSearchResponse, searchListings, SearchError, PAGE_SIZE } from '../src/realtor.js';
import { HttpError } from '../src/http.js';

test('buildSearchQuery: status enum, escaped location, price, types, stable sort', () => {
    const q = buildSearchQuery({
        location: 'Coeur d"Alene, ID',
        minPrice: 50000,
        maxPrice: 200000.7,
        propertyTypes: ['single_family', 'castle'],
        offset: 400,
    });
    assert.match(q, /status:\[for_sale\]/);
    assert.ok(q.includes('search_location:{location:"Coeur d\\"Alene, ID"}'));
    assert.match(q, /list_price:\{min:50000,max:200000\}/);
    assert.match(q, /type:\["single_family"\]/);
    assert.ok(!q.includes('castle'));
    assert.match(q, /sort:\[\{field:list_price,direction:asc\},\{field:list_date,direction:desc\}\]/);
    assert.match(q, /limit:200, offset:400/);
    assert.ok(!buildSearchQuery({ location: 'x' }).includes('list_price:{'));
});

test('parseSearchResponse: ok, location not found, validation error, bad shape', () => {
    assert.deepEqual(parseSearchResponse({ data: { home_search: { total: 2, results: [{ property_id: '1' }, null, {}] } } }), {
        total: 2,
        results: [{ property_id: '1' }],
    });
    const geo = {
        data: { home_search: null },
        errors: [{ message: 'GeoParser API (Location not found or supported)', extensions: { code: 'BAD_SEARCH_ERROR' } }],
    };
    assert.throws(
        () => parseSearchResponse(geo),
        (e) => e instanceof SearchError && e.code === 'LOCATION_NOT_FOUND' && !e.retryable,
    );
    const val = { errors: [{ message: 'bad field', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }] };
    assert.throws(
        () => parseSearchResponse(val),
        (e) => e.code === 'GRAPHQL_VALIDATION_FAILED' && !e.retryable,
    );
    assert.throws(
        () => parseSearchResponse({ errors: [{ message: 'boom' }] }),
        (e) => e.retryable === true,
    );
    assert.throws(
        () => parseSearchResponse(null),
        (e) => e.retryable === true,
    );
    assert.throws(
        () => parseSearchResponse({ data: {} }),
        (e) => e.retryable === true,
    );
});

/** Fake HttpClient that serves a list of canned responses (or errors) in order. */
function fakeHttp(responses) {
    const calls = [];
    return {
        calls,
        async request(url, opts) {
            calls.push(opts.json.query);
            const r = responses.shift();
            if (r instanceof Error) throw r;
            return r;
        },
    };
}
const page = (n, total, start = 0) => ({
    data: { home_search: { total, results: Array.from({ length: n }, (_, i) => ({ property_id: String(start + i) })) } },
});
const collect = async (it) => {
    const out = [];
    for await (const x of it) out.push(x);
    return out;
};

test('searchListings pages until total is reached', async () => {
    const http = fakeHttp([page(PAGE_SIZE, 450), page(PAGE_SIZE, 450, 200), page(50, 450, 400)]);
    const totals = [];
    const out = await collect(searchListings(http, { location: 'x' }, ({ total }) => totals.push(total)));
    assert.equal(out.length, 450);
    assert.equal(http.calls.length, 3);
    assert.match(http.calls[2], /offset:400/);
    assert.deepEqual(totals, [450, 450, 450]);
});

test('searchListings respects maxScan and stops on an empty page', async () => {
    const http = fakeHttp([page(200, 10000), page(50, 10000, 200)]);
    const out = await collect(searchListings(http, { location: 'x', maxScan: 250 }));
    assert.equal(out.length, 250);
    assert.match(http.calls[1], /limit:50/);
    const empty = await collect(searchListings(fakeHttp([page(0, 0)]), { location: 'x' }));
    assert.deepEqual(empty, []);
    const shortTotal = fakeHttp([page(0, 999)]);
    assert.deepEqual(await collect(searchListings(shortTotal, { location: 'x' })), []);
    assert.equal(shortTotal.calls.length, 1);
});

test('searchListings converts an HTTP 400 GraphQL geo error into LOCATION_NOT_FOUND', async () => {
    const body = JSON.stringify({
        errors: [{ message: 'GeoParser API (Location not found or supported)', extensions: { code: 'BAD_SEARCH_ERROR' } }],
    });
    const http = fakeHttp([new HttpError('HTTP 400', { status: 400, body })]);
    await assert.rejects(collect(searchListings(http, { location: 'Nowhere, ZZ' })), (e) => e.code === 'LOCATION_NOT_FOUND');
});

test('searchListings retries a transient GraphQL error twice, then gives up', async () => {
    const transient = { errors: [{ message: 'upstream timeout' }] };
    const ok = await collect(searchListings(fakeHttp([transient, page(3, 3)]), { location: 'x' }));
    assert.equal(ok.length, 3);
    await assert.rejects(collect(searchListings(fakeHttp([transient, transient, transient]), { location: 'x' })), /upstream timeout/);
});

test('searchListings surfaces a 403 block to the caller (so main.js can switch to a proxy)', async () => {
    const http = fakeHttp([new HttpError('HTTP 403', { status: 403, body: '<html>Request blocked</html>' })]);
    await assert.rejects(collect(searchListings(http, { location: 'x' })), (e) => e instanceof HttpError && e.status === 403);
});
