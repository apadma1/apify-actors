/**
 * "Front-end" tests: the Apify input form (input_schema.json), the Store output tables (dataset views),
 * the output schema, actor.json and the README must all agree with what the code really produces.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { normalizeInput } from '../src/filters.js';
import { parseLocations } from '../src/locations.js';
import { normalizeRealtor } from '../src/normalize.js';
import { scoreListing } from '../src/scoring.js';
import { toOutput } from '../src/main.js';

const root = new URL('../', import.meta.url);
const readJson = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const actor = readJson('.actor/actor.json');
const input = readJson('.actor/input_schema.json');
const dataset = readJson('.actor/dataset_schema.json');
const output = readJson('.actor/output_schema.json');
const pkg = readJson('package.json');
const sample = readJson('samples/sample-output.json');
const readme = readFileSync(new URL('README.md', root), 'utf8');
const fixture = readJson('test/fixtures/realtor-search-page.json');
const BT = String.fromCharCode(96);

const EDITORS = {
    string: ['textfield', 'textarea', 'select', 'datepicker', 'hidden', 'javascript', 'python', 'json'],
    array: ['stringList', 'select', 'json', 'requestListSources', 'keyValue', 'hidden'],
    object: ['proxy', 'json', 'hidden'],
};
const FORMATS = new Set(['text', 'number', 'date', 'link', 'boolean', 'image', 'array', 'object']);
const jsType = (v) => (Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

test('actor.json points at files that exist and matches package.json', () => {
    assert.equal(actor.actorSpecification, 1);
    assert.equal(actor.name, pkg.name);
    for (const f of [actor.input, actor.output, actor.storages.dataset, actor.dockerfile]) {
        assert.ok(existsSync(new URL('.actor/' + f.replace('./', ''), root)), f);
    }
    // Apify platform limits (apify push rejects longer values)
    assert.ok(actor.title.length <= 63, 'title must be <= 63 chars, got ' + actor.title.length);
    assert.ok(
        actor.description.length >= 100 && actor.description.length <= 300,
        'description must be 100-300 chars, got ' + actor.description.length,
    );
});

test('input schema: every field is well-formed for the Apify form', () => {
    assert.equal(input.schemaVersion, 1);
    assert.equal(input.type, 'object');
    for (const [name, p] of Object.entries(input.properties)) {
        assert.ok(p.title && p.description && p.type, name + ' needs title, description, type');
        if (EDITORS[p.type]) assert.ok(EDITORS[p.type].includes(p.editor), name + ': editor "' + p.editor + '" not valid for ' + p.type);
        if ('default' in p) {
            const t = jsType(p.default);
            assert.ok(t === p.type || (p.type === 'number' && t === 'integer'), name + ': default type ' + t + ' != ' + p.type);
        }
        if (p.type === 'integer' && 'default' in p) {
            if ('minimum' in p) assert.ok(p.default >= p.minimum, name + ' default < minimum');
            if ('maximum' in p) assert.ok(p.default <= p.maximum, name + ' default > maximum');
        }
        if (p.editor === 'select' && p.type === 'array') assert.equal(p.items.enum.length, p.items.enumTitles.length);
    }
    for (const r of input.required) assert.ok(input.properties[r], 'required field ' + r + ' missing');
});

test('input schema defaults and prefill produce a valid run configuration', () => {
    const defaults = Object.fromEntries(
        Object.entries(input.properties)
            .filter(([, p]) => 'default' in p)
            .map(([k, p]) => [k, p.default]),
    );
    assert.deepEqual(normalizeInput(defaults).errors, []);
    for (const src of [input.properties.locations.prefill, input.properties.locations.default]) {
        const locs = parseLocations(src);
        assert.ok(locs.length > 0 && locs.every((l) => !l.error), JSON.stringify(locs));
    }
    const { options, warnings } = normalizeInput({ propertyTypes: input.properties.propertyTypes.items.enum });
    assert.deepEqual(warnings, []);
    assert.equal(options.propertyTypes.length, input.properties.propertyTypes.items.enum.length);
});

test('every input field is read by the code and documented in the README', () => {
    const code = ['main.js', 'filters.js'].map((f) => readFileSync(new URL('src/' + f, root), 'utf8')).join('\n');
    for (const name of Object.keys(input.properties)) {
        assert.ok(code.includes(name), name + ' is never read by src/');
        assert.ok(readme.includes(BT + name + BT), name + ' is not documented in README.md');
    }
});

test('dataset views only reference fields that exist in the schema', () => {
    const props = dataset.fields.properties;
    for (const [view, v] of Object.entries(dataset.views)) {
        for (const f of v.transformation.fields) assert.ok(props[f], view + ': unknown field ' + f);
        for (const [f, d] of Object.entries(v.display.properties ?? {})) {
            assert.ok(v.transformation.fields.includes(f), view + ': display field ' + f + ' not in transformation');
            assert.ok(FORMATS.has(d.format), view + ': bad format ' + d.format);
        }
    }
    assert.ok(dataset.views.overview, 'overview view is required (used by output schema)');
});

test('toOutput emits exactly the fields declared in dataset_schema.json', () => {
    const raw = fixture.data.home_search.results[0];
    const l = normalizeRealtor(raw, { searchLocation: 'Indianapolis, IN' });
    const rec = toOutput(l, scoreListing(l), { includeDescription: true, scrapedAt: new Date().toISOString() });
    assert.deepEqual(Object.keys(rec).sort(), Object.keys(dataset.fields.properties).sort());
    for (const r of dataset.fields.required) assert.ok(rec[r] != null, 'required field ' + r + ' is null');
});

test('every field used in the Store views exists in the REAL sample output (samples/sample-output.json)', () => {
    assert.ok(Array.isArray(sample) && sample.length >= 5, 'sample must contain real records');
    for (const [view, v] of Object.entries(dataset.views)) {
        for (const f of v.transformation.fields) {
            for (const rec of sample) assert.ok(f in rec, view + ': field ' + f + ' missing from a sample record');
        }
    }
    for (const f of dataset.views.overview.transformation.fields) {
        assert.ok(
            sample.some((r) => r[f] != null && !(Array.isArray(r[f]) && !r[f].length)),
            'overview column ' + f + ' is empty in every sample record',
        );
    }
    for (const rec of sample) {
        assert.ok(rec.motivationScore >= 0 && rec.motivationScore <= 100);
        assert.match(rec.url, /^https:\/\/www\.realtor\.com\//);
        if (rec.primaryPhoto) assert.match(rec.primaryPhoto, /^https:\/\//);
    }
});

test('output schema links to the dataset view and RUN_SUMMARY', () => {
    assert.equal(output.actorOutputSchemaVersion, 1);
    assert.match(output.properties.listings.template, /view=overview/);
    assert.match(output.properties.runSummary.template, /RUN_SUMMARY/);
});
