import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeRealtor, photoUrl, formatPhone, daysBetween } from '../src/normalize.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/realtor-search-page.json', import.meta.url)));
const [reduced, plain, pending] = fixture.data.home_search.results;
const NOW = Date.parse('2026-12-10T17:00:00Z');

test('photoUrl upgrades thumbnails to https 1024x768', () => {
    assert.equal(photoUrl('http://ap.rdcpix.com/abcl-m123s.jpg'), 'https://ap.rdcpix.com/abcl-m123od-w1024_h768.jpg');
    assert.equal(photoUrl('https://example.com/a.png'), 'https://example.com/a.png');
    assert.equal(photoUrl(null), null);
});

test('formatPhone and daysBetween', () => {
    assert.equal(formatPhone('3175550100'), '(317) 555-0100');
    assert.equal(formatPhone('13175550100'), '(317) 555-0100');
    assert.equal(formatPhone('555'), '555');
    assert.equal(formatPhone(null), null);
    assert.equal(daysBetween('2026-12-01T17:00:00Z', NOW), 9);
    assert.equal(daysBetween('not a date', NOW), null);
    assert.equal(daysBetween('2027-01-01T00:00:00Z', NOW), 0);
});

test('normalizes a real price-reduced listing (fixture captured from Realtor.com)', () => {
    const l = normalizeRealtor(reduced, { now: NOW, maxPhotos: 3, searchLocation: 'Indianapolis, IN' });
    assert.equal(l.propertyId, reduced.property_id);
    assert.equal(l.source, 'realtor.com');
    assert.match(l.url, /^https:\/\/www\.realtor\.com\/realestateandhomes-detail\//);
    assert.equal(l.listPrice, reduced.list_price);
    assert.equal(l.priceReducedAmount, reduced.price_reduced_amount);
    assert.equal(l.priceBeforeLastCut, reduced.list_price + reduced.price_reduced_amount);
    assert.equal(l.priceCutPercent, Math.round((reduced.price_reduced_amount / l.priceBeforeLastCut) * 1000) / 10);
    assert.equal(l.isPriceReduced, true);
    assert.equal(l.state, 'IN');
    assert.equal(l.city, 'Indianapolis');
    assert.match(l.zip, /^\d{5}$/);
    assert.ok(l.photos.length <= 3 && l.photos.every((p) => p.startsWith('https://')));
    assert.ok(l.primaryPhoto.startsWith('https://'));
    assert.equal(l.searchLocation, 'Indianapolis, IN');
    assert.equal(typeof l.description, 'string');
});

test('relisted homes: DOM counts from the earlier price change, not the reset list date', () => {
    const l = normalizeRealtor(
        { ...reduced, list_date: '2026-12-09T00:00:00Z', last_price_change_date: '2026-10-01T00:00:00Z' },
        { now: NOW },
    );
    assert.ok(l.daysOnMarket >= 70, 'DOM should be ~70 days, got ' + l.daysOnMarket);
    const fresh = normalizeRealtor({ ...plain, list_date: '2026-12-01T17:00:00Z', last_price_change_date: null }, { now: NOW });
    assert.equal(fresh.daysOnMarket, 9);
});

test('listing without a price cut', () => {
    const l = normalizeRealtor(plain, { now: NOW });
    assert.equal(l.priceReducedAmount, null);
    assert.equal(l.priceCutPercent, null);
    assert.equal(l.priceBeforeLastCut, null);
    assert.equal(l.isPriceReduced, false);
    assert.equal(l.agentName, 'Jane Agent');
    assert.equal(l.agentPhone, '(317) 555-0100');
    assert.equal(l.agentEmail, 'agent@example.com');
    assert.equal(l.officePhone, '(317) 555-0199');
    assert.ok(l.brokerName);
});

test('pending flag', () => {
    assert.equal(normalizeRealtor(pending, { now: NOW }).isPending, true);
});

test('sparse / malformed records never throw and yield nulls', () => {
    const l = normalizeRealtor({ property_id: 123 }, { now: NOW });
    assert.equal(l.propertyId, '123');
    assert.equal(l.url, null);
    assert.equal(l.listPrice, null);
    assert.equal(l.daysOnMarket, null);
    assert.deepEqual(l.photos, []);
    assert.equal(l.agentName, null);
    const weird = normalizeRealtor(
        { property_id: '1', list_price: 'abc', price_reduced_amount: -5, photos: 'x', advertisers: {} },
        { now: NOW },
    );
    assert.equal(weird.listPrice, null);
    assert.equal(weird.priceReducedAmount, null);
});
