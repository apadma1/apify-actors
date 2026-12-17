import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRemoteOnlyJob, matchesJobFilters, normalizeJobFilters } from '../src/filters.js';
import { workdayPostedOnToIso } from '../src/normalize.js';

const NOW = Date.parse('2026-12-10T15:00:00.000Z');

function job(extra) {
    return {
        title: 'Engineer',
        department: 'Product',
        team: null,
        location: 'San Francisco',
        locations: ['San Francisco'],
        country: 'US',
        workplaceType: 'onsite',
        isRemote: false,
        postedAt: '2026-12-09T00:00:00.000Z',
        postedAtIsApproximate: false,
        ...extra,
    };
}

test('remote-only keeps remote jobs and drops hybrid even when the ATS sets isRemote', () => {
    assert.equal(isRemoteOnlyJob({ workplaceType: 'remote', isRemote: false }), true);
    assert.equal(isRemoteOnlyJob({ workplaceType: 'hybrid', isRemote: true }), false);
    assert.equal(isRemoteOnlyJob({ workplaceType: 'onsite', isRemote: true }), false);
    assert.equal(isRemoteOnlyJob({ workplaceType: null, isRemote: true }), true);
    assert.equal(isRemoteOnlyJob({ workplaceType: null, isRemote: false }), false);

    const filters = normalizeJobFilters({ remoteOnly: true }, NOW);
    assert.equal(matchesJobFilters(job({ workplaceType: 'hybrid', isRemote: true }), filters, false), false);
    assert.equal(matchesJobFilters(job({ workplaceType: 'remote', isRemote: true, location: 'Remote - US' }), filters, false), true);
    assert.equal(matchesJobFilters(job({ workplaceType: null, isRemote: null }), filters, true), true);
    assert.equal(matchesJobFilters(job({ workplaceType: null, isRemote: null }), filters, false), false);
});

test('keyword, exclude and location filters', () => {
    const filters = normalizeJobFilters(
        { keywords: ['Engineer', 'designer'], excludeKeywords: 'Intern', locations: ['San Francisco', 'Remote'] },
        NOW,
    );
    assert.equal(matchesJobFilters(job({ title: 'Product Engineer' }), filters), true);
    assert.equal(matchesJobFilters(job({ title: 'Designer', department: 'Brand', team: 'Web' }), filters), true);
    assert.equal(matchesJobFilters(job({ title: 'Accountant' }), filters), false);
    assert.equal(matchesJobFilters(job({ title: 'Engineer Intern' }), filters), false);
    assert.equal(matchesJobFilters(job({ location: 'Austin', locations: ['Austin'], country: 'US' }), filters), false);
    assert.equal(matchesJobFilters(job({ location: 'Austin', locations: ['Austin'], workplaceType: 'remote' }), filters), true);
});

test('posted-within uses one day of slack for approximate Workday dates', () => {
    const filters = normalizeJobFilters({ postedWithinDays: 30 }, NOW);
    const recent = workdayPostedOnToIso('Posted 3 Days Ago', new Date(NOW));
    const edge = workdayPostedOnToIso('Posted 30 Days Ago', new Date(NOW));
    const old = workdayPostedOnToIso('Posted 40 Days Ago', new Date(NOW));
    assert.equal(matchesJobFilters(job({ postedAt: recent.iso, postedAtIsApproximate: true }), filters), true);
    assert.equal(matchesJobFilters(job({ postedAt: edge.iso, postedAtIsApproximate: true }), filters), true);
    assert.equal(matchesJobFilters(job({ postedAt: old.iso, postedAtIsApproximate: true }), filters), false);
    assert.equal(matchesJobFilters(job({ postedAt: '2026-11-01T00:00:00.000Z', postedAtIsApproximate: false }), filters), false);
    assert.equal(matchesJobFilters(job({ postedAt: null }), filters), true);
});
