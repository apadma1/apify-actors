import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    KEYWORD_SIGNALS,
    CAPS,
    matchKeywords,
    customKeywordMatchers,
    priceCutPoints,
    daysOnMarketPoints,
    levelFor,
    scoreListing,
} from '../src/scoring.js';

const labels = (text, m) => matchKeywords(text, m).map((x) => x.label);

test('built-in keywords match common listing phrasing', () => {
    const cases = {
        'as-is': ['Sold AS-IS.', 'Property is being sold as is, where is.', 'Selling "as is".', 'Home sold in as is condition'],
        'fixer upper': ['Great fixer upper!', 'fixer-upper on a big lot', 'Calling all fixers', 'A true fixer'],
        'investor special': ['INVESTOR SPECIAL in Fountain Square'],
        'handyman special': ['Handyman special', "handyman's dream"],
        'cash only': ['Cash only.', 'cash buyers only please', 'Cash offers only'],
        'motivated seller': ['Motivated seller!', 'Seller is motivated', 'highly motivated'],
        'must sell': ['Must sell quickly', 'needs to sell'],
        'estate sale': ['Estate sale – sold by heirs', 'Estate of John Doe'],
        probate: ['Probate sale, court approval required'],
        'foreclosure / REO': ['Bank-owned REO property', 'Short sale', 'Foreclosure'],
        'needs work': ['Needs work', 'needs TLC', 'Needs some updating', 'Needs a lot of love'],
        'major repairs': ['fire damaged', 'Foundation issues', 'needs a new roof', 'teardown'],
        'no repairs by seller': ['Seller will not make any repairs', 'No repairs'],
        'sweat equity': ['Bring your tools and some sweat equity', 'Diamond in the rough'],
        'bring all offers': ['Bring all offers!', 'All offers considered', 'Make an offer', 'OBO'],
        'priced to sell': ['Priced to sell!', 'priced below market', 'Quick sale wanted'],
        'investor opportunity': ['Investors welcome', 'Great for investors', 'flip opportunity', 'BRRRR candidate', 'full rehab'],
        vacant: ['Vacant and easy to show'],
        'tenant occupied': ['Tenant occupied, do not disturb', 'tenants in place'],
        relocation: ['Owner relocating'],
        divorce: ['Divorce sale'],
    };
    for (const [label, texts] of Object.entries(cases)) {
        for (const t of texts) assert.ok(labels(t).includes(label), label + ' should match "' + t + '"');
    }
});

test('built-in keywords avoid obvious false positives', () => {
    const clean = [
        'Move-in ready with quartz countertops, an island and a new roof installed 2023.',
        'Such as is common here, the yard is large.',
        'Rehabbed top to bottom and freshly painted.',
        'Oreo the cat not included.',
        'The heirloom rose garden is stunning.',
        'Recently flipped with permits.',
    ];
    for (const t of clean) assert.deepEqual(labels(t), [], 'should not match: ' + t);
});

test('every built-in signal has a label, points and a regex', () => {
    for (const s of KEYWORD_SIGNALS) {
        assert.ok(s.label && s.points > 0 && typeof s.re.test === 'function');
    }
    assert.equal(new Set(KEYWORD_SIGNALS.map((s) => s.label)).size, KEYWORD_SIGNALS.length);
});

test('custom keywords: case-insensitive, whole word, hyphen/space tolerant, regex-safe', () => {
    const m = customKeywordMatchers(['Owner Finance', 'land contract', 'c++', ' '], 10);
    assert.equal(m.length, 3);
    assert.deepEqual(labels('OWNER-FINANCE available', m), ['owner finance']);
    assert.deepEqual(labels('Land  contract terms', m), ['land contract']);
    assert.deepEqual(labels('landlord contracting', m), []);
    assert.deepEqual(labels('needs c++ dev', m), ['c++']);
});

test('price cut and DOM point ladders', () => {
    assert.equal(priceCutPoints(null), 0);
    assert.equal(priceCutPoints(0), 0);
    assert.equal(priceCutPoints(1), 3);
    assert.equal(priceCutPoints(5), 10);
    assert.equal(priceCutPoints(10), 15);
    assert.equal(priceCutPoints(25), 22);
    assert.equal(priceCutPoints(25, 3), CAPS.priceCut);
    assert.equal(priceCutPoints(5, 30), 10);
    assert.equal(daysOnMarketPoints(null), 0);
    assert.equal(daysOnMarketPoints(10), 0);
    assert.equal(daysOnMarketPoints(30), 4);
    assert.equal(daysOnMarketPoints(90), 12);
    assert.equal(daysOnMarketPoints(400), 20);
    assert.deepEqual([0, 10, 35, 60].map(levelFor), ['none', 'mild', 'warm', 'hot']);
});

test('scoreListing: explainable – breakdown sums to the score and signals list every point', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    const s = scoreListing(
        {
            description: 'Investor special! Sold as-is. Needs work.',
            priceCutPercent: 12.5,
            priceReducedAmount: 20000,
            lastPriceChangeDate: '2026-12-05T00:00:00Z',
            daysOnMarket: 130,
            tags: ['investment_opportunity'],
        },
        { now },
    );
    const b = s.scoreBreakdown;
    assert.equal(b.keywords, 40);
    assert.equal(b.priceCut, 18);
    assert.equal(b.daysOnMarket, 16);
    assert.equal(b.flags, 5);
    assert.equal(s.motivationScore, 79);
    assert.equal(s.motivationLevel, 'hot');
    assert.deepEqual(s.matchedKeywords, ['as-is', 'investor special', 'needs work']);
    assert.equal(s.motivationSignals.length, 6);
    assert.ok(s.motivationSignals.some((x) => x.includes('Price cut 12.5% ($20,000), last change 5d ago (+18)')));
});

test('scoreListing: caps keep the score within 0-100', () => {
    const text =
        KEYWORD_SIGNALS.map((s) => s.label).join('. ') +
        '. as-is fixer upper investor special cash only motivated seller must sell probate';
    const s = scoreListing({
        description: text,
        priceCutPercent: 50,
        daysOnMarket: 999,
        isForeclosure: true,
        tags: ['investment_opportunity'],
    });
    assert.equal(s.scoreBreakdown.keywords, CAPS.keywords);
    assert.equal(s.scoreBreakdown.flags, CAPS.flags);
    assert.ok(s.motivationScore <= 100);
    const zero = scoreListing({});
    assert.equal(zero.motivationScore, 0);
    assert.deepEqual(zero.matchedKeywords, []);
    assert.equal(zero.motivationLevel, 'none');
});
