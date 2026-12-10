/**
 * Live integration tests against Realtor.com. Skipped unless LIVE=1 (never run in CI – they hit the network).
 *   LIVE=1 LIVE_RESULTS=/tmp/live.json npm run test:live
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { HttpClient } from '../../src/http.js';
import { parseLocation } from '../../src/locations.js';
import { searchListings } from '../../src/realtor.js';
import { normalizeRealtor } from '../../src/normalize.js';
import { scoreListing } from '../../src/scoring.js';
import { normalizeInput, rejectReason } from '../../src/filters.js';

const LIVE = process.env.LIVE === '1';
const MARKETS = (process.env.LIVE_MARKETS || 'Indianapolis, IN|Dallas, TX|Cleveland, OH|46201').split('|');
const results = { startedAt: new Date().toISOString(), markets: [], edgeCases: [] };
const http = new HttpClient({ maxConcurrency: 1, maxRequestsPerMinute: 40 });
const opts = normalizeInput({}).options;

for (const market of MARKETS) {
    test('live market: ' + market, { skip: !LIVE, timeout: 600_000 }, async () => {
        const loc = parseLocation(market);
        assert.ok(!loc.error, loc.error);
        const t0 = Date.now();
        const before = { ...http.stats };
        let available = 0;
        const ids = new Set();
        let dupes = 0;
        const rows = [];
        for await (const raw of searchListings(http, { location: loc.query, maxScan: 10000 }, ({ total }) => (available = total))) {
            if (ids.has(raw.property_id)) {
                dupes++;
                continue;
            }
            ids.add(raw.property_id);
            const l = normalizeRealtor(raw, { searchLocation: market });
            rows.push({ ...l, ...scoreListing(l) });
        }
        const matched = rows.filter((r) => !rejectReason(r, opts));
        const pct = (f) => Math.round((rows.filter(f).length / Math.max(1, rows.length)) * 1000) / 10;
        const stat = {
            market,
            query: loc.query,
            available,
            scanned: rows.length,
            duplicatesAcrossPages: dupes,
            matchedAtDefaultScore25: matched.length,
            hot: matched.filter((r) => r.motivationLevel === 'hot').length,
            warm: matched.filter((r) => r.motivationLevel === 'warm').length,
            withKeyword: rows.filter((r) => r.matchedKeywords.length).length,
            priceReduced: rows.filter((r) => r.isPriceReduced).length,
            dom90plus: rows.filter((r) => r.daysOnMarket >= 90).length,
            fieldFillPct: {
                address: pct((r) => r.address),
                listPrice: pct((r) => r.listPrice != null),
                beds: pct((r) => r.beds != null),
                sqft: pct((r) => r.sqft != null),
                yearBuilt: pct((r) => r.yearBuilt != null),
                description: pct((r) => r.description),
                daysOnMarket: pct((r) => r.daysOnMarket != null),
                agentName: pct((r) => r.agentName),
                agentPhone: pct((r) => r.agentPhone),
                primaryPhoto: pct((r) => r.primaryPhoto),
            },
            requests: http.stats.requests - before.requests,
            retries: http.stats.retries - before.retries,
            blocked: http.stats.blocked - before.blocked,
            seconds: Math.round((Date.now() - t0) / 100) / 10,
            topKeywords: Object.entries(rows.flatMap((r) => r.matchedKeywords).reduce((a, k) => ((a[k] = (a[k] || 0) + 1), a), {}))
                .sort((a, b) => b[1] - a[1])
                .slice(0, 8),
        };
        results.markets.push(stat);
        assert.ok(available > 0, 'no listings available');
        assert.ok(rows.length >= Math.min(available, 10000) * 0.95, 'scanned ' + rows.length + ' of ' + available);
        assert.ok(matched.length > 0, 'no motivated listings found');
        assert.ok(stat.fieldFillPct.address > 95 && stat.fieldFillPct.listPrice > 95 && stat.fieldFillPct.description > 80);
        for (const r of matched.slice(0, 50)) {
            assert.match(r.url, /^https:\/\/www\.realtor\.com\//);
            assert.ok(r.motivationScore >= 25 && r.motivationSignals.length > 0);
        }
    });
}

test('live edge: unknown city returns LOCATION_NOT_FOUND (not a crash)', { skip: !LIVE }, async () => {
    const it = searchListings(http, { location: 'Qzxvbnmtown, IN' });
    let err;
    try {
        for await (const _ of it) break;
    } catch (e) {
        err = e;
    }
    results.edgeCases.push({ case: 'unknown city "Qzxvbnmtown, IN"', outcome: err ? err.code || err.message : 'returned results' });
    assert.equal(err?.code, 'LOCATION_NOT_FOUND');
});

test('live edge: impossible price filter returns zero results cleanly', { skip: !LIVE }, async () => {
    let n = 0;
    let total = null;
    for await (const _ of searchListings(http, { location: 'Indianapolis, IN', minPrice: 900_000_000 }, (p) => (total = p.total))) n++;
    results.edgeCases.push({ case: 'minPrice $900M in Indianapolis', outcome: 'total=' + total + ', yielded=' + n });
    assert.equal(n, 0);
});

test('live edge: unused ZIP code', { skip: !LIVE }, async () => {
    let err = null;
    let n = 0;
    try {
        for await (const _ of searchListings(http, { location: '99999' })) n++;
    } catch (e) {
        err = e;
    }
    results.edgeCases.push({ case: 'ZIP 99999 (not assigned)', outcome: err ? err.code || err.message : 'yielded=' + n });
    assert.ok(err?.code === 'LOCATION_NOT_FOUND' || n === 0);
});

test('write live results', { skip: !LIVE }, () => {
    results.finishedAt = new Date().toISOString();
    results.http = http.stats;
    if (process.env.LIVE_RESULTS) writeFileSync(process.env.LIVE_RESULTS, JSON.stringify(results, null, 2));
});
