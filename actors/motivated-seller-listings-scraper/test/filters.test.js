import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput, rejectReason } from '../src/filters.js';

test('normalizeInput: defaults', () => {
    const { options: o, errors, warnings } = normalizeInput({});
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, []);
    assert.equal(o.minMotivationScore, 25);
    assert.equal(o.maxResultsPerLocation, 500);
    assert.equal(o.maxListingsToScanPerLocation, 10000);
    assert.equal(o.maxPhotos, 10);
    assert.equal(o.includeDescription, true);
    assert.equal(o.onlyNewOrPriceCut, false);
});

test('normalizeInput: validation and coercion', () => {
    assert.match(normalizeInput({ minPrice: 300000, maxPrice: 100000 }).errors[0], /maxPrice/);
    const { options: o, warnings } = normalizeInput({
        propertyTypes: ['single_family', 'castle'],
        minMotivationScore: 500,
        maxPhotos: 999,
        minDaysOnMarket: -5,
        keywords: 'owner finance, land contract',
        requireKeywordMatch: true,
        excludeKeywords: ['55+', ' Auction '],
    });
    assert.deepEqual(o.propertyTypes, ['single_family']);
    assert.match(warnings[0], /castle/);
    assert.equal(o.minMotivationScore, 100);
    assert.equal(o.maxPhotos, 50);
    assert.equal(o.minDaysOnMarket, 0);
    assert.deepEqual(o.keywords, ['owner finance', 'land contract']);
    assert.deepEqual(o.excludeKeywords, ['55+', 'auction']);
});

const base = {
    isPending: false,
    listPrice: 150000,
    beds: 3,
    description: 'Sold as-is, investor special',
    daysOnMarket: 100,
    isPriceReduced: true,
    priceCutPercent: 8,
    priceReducedAmount: 12000,
    matchedKeywords: ['as-is', 'investor special'],
    motivationScore: 52,
};
const opts = (o = {}) => normalizeInput({ minMotivationScore: 0, ...o }).options;

test('rejectReason: each filter', () => {
    assert.equal(rejectReason(base, opts()), null);
    assert.equal(rejectReason({ ...base, isPending: true }, opts()), 'pending');
    assert.equal(rejectReason({ ...base, isPending: true }, opts({ includePending: true })), null);
    assert.equal(rejectReason(base, opts({ minPrice: 200000 })), 'price');
    assert.equal(rejectReason(base, opts({ maxPrice: 100000 })), 'price');
    assert.equal(rejectReason(base, opts({ minBeds: 4 })), 'beds');
    assert.equal(rejectReason(base, opts({ excludeKeywords: ['INVESTOR'] })), 'excludeKeyword');
    assert.equal(rejectReason(base, opts({ minDaysOnMarket: 120 })), 'daysOnMarket');
    assert.equal(rejectReason({ ...base, daysOnMarket: null }, opts({ minDaysOnMarket: 1 })), 'daysOnMarket');
    assert.equal(rejectReason({ ...base, isPriceReduced: false }, opts({ onlyPriceReduced: true })), 'notReduced');
    assert.equal(rejectReason(base, opts({ minPriceCutPercent: 10 })), 'priceCut');
    assert.equal(rejectReason(base, opts({ minPriceCutAmount: 15000 })), 'priceCut');
    assert.equal(rejectReason(base, opts({ minMotivationScore: 60 })), 'score');
});

test('rejectReason: keyword requirement (any built-in or custom keyword)', () => {
    assert.equal(rejectReason(base, opts({ requireKeywordMatch: true })), null);
    assert.equal(rejectReason({ ...base, matchedKeywords: [] }, opts({ requireKeywordMatch: true })), 'keyword');
    assert.equal(
        rejectReason({ ...base, matchedKeywords: ['owner finance'] }, opts({ requireKeywordMatch: true, keywords: ['Owner Finance'] })),
        null,
    );
});
