import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLocation, parseLocations, US_STATES } from '../src/locations.js';

test('ZIP codes', () => {
    assert.deepEqual(parseLocation('46201'), { input: '46201', type: 'zip', query: '46201' });
    assert.equal(parseLocation('46201-1234').query, '46201');
    assert.match(parseLocation('00000').error, /Invalid ZIP/);
    assert.match(parseLocation('4620').error, /5 digits/);
    assert.match(parseLocation('462011').error, /5 digits/);
});

test('City, ST and City, State', () => {
    assert.deepEqual(parseLocation('Indianapolis, IN'), { input: 'Indianapolis, IN', type: 'city', query: 'Indianapolis, IN' });
    assert.equal(parseLocation('dallas, tx').query, 'dallas, TX');
    assert.equal(parseLocation('Dallas, Texas').query, 'Dallas, TX');
    assert.equal(parseLocation("Coeur d'Alene, ID").query, "Coeur d'Alene, ID");
    assert.equal(parseLocation('Winston-Salem,NC').query, 'Winston-Salem, NC');
    assert.equal(parseLocation('  St. Louis ,  MO ').query, 'St. Louis, MO');
});

test('states map to full names (Realtor.com treats "IN" as ambiguous)', () => {
    assert.deepEqual(parseLocation('IN'), { input: 'IN', type: 'state', query: 'Indiana' });
    assert.equal(parseLocation('indiana').query, 'Indiana');
    assert.equal(parseLocation('tx').query, 'Texas');
    assert.equal(Object.keys(US_STATES).length, 52);
});

test('invalid locations are reported, not thrown', () => {
    assert.match(parseLocation('').error, /Empty/);
    assert.match(parseLocation('Springfield, ZZ').error, /Unknown US state/);
    assert.match(parseLocation('just some words').error, /Unrecognized/);
    assert.match(parseLocation('x'.repeat(101)).error, /too long/);
    assert.match(parseLocation(null).error, /Empty/);
});

test('parseLocations accepts arrays and strings, drops blanks and duplicates', () => {
    const out = parseLocations(['Indianapolis, IN', 'indianapolis, in', '', '46201', { url: 'Dallas, TX' }, 'bad zip 1']);
    assert.deepEqual(
        out.map((l) => l.query ?? 'ERR'),
        ['Indianapolis, IN', '46201', 'Dallas, TX', 'ERR'],
    );
    assert.equal(parseLocations('46201\n46202').length, 2);
    assert.deepEqual(parseLocations(undefined), []);
});
