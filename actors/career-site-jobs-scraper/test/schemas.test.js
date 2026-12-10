/**
 * Front-end checks: the Apify input form, dataset views, output schema and README
 * have to match the fields the Actor actually reads and writes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseSource } from '../src/detect.js';
import { makeJob, EMPTY_JOB } from '../src/normalize.js';

const root = new URL('../', import.meta.url);
const readJson = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const actor = readJson('.actor/actor.json');
const input = readJson('.actor/input_schema.json');
const dataset = readJson('.actor/dataset_schema.json');
const output = readJson('.actor/output_schema.json');
const pkg = readJson('package.json');
const sample = readJson('samples/sample-output.json');
const readme = readFileSync(new URL('README.md', root), 'utf8');
const mainSrc = ['main.js', 'filters.js'].map((f) => readFileSync(new URL('src/' + f, root), 'utf8')).join('\n');
const BT = String.fromCharCode(96);

const EDITORS = {
    string: ['textfield', 'textarea', 'select', 'datepicker', 'hidden', 'javascript', 'python', 'json'],
    array: ['stringList', 'select', 'json', 'requestListSources', 'keyValue', 'hidden'],
    object: ['proxy', 'json', 'hidden'],
};
const FORMATS = new Set(['text', 'number', 'date', 'link', 'boolean', 'image', 'array', 'object']);
const jsType = (v) => (Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

test('actor.json points at files that exist and stays inside Apify limits', () => {
    assert.equal(actor.actorSpecification, 1);
    assert.equal(actor.name, pkg.name);
    for (const f of [actor.input, actor.output, actor.storages.dataset, actor.dockerfile]) {
        assert.ok(existsSync(new URL('.actor/' + f.replace('./', ''), root)), f);
    }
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
    }
    for (const r of input.required) assert.ok(input.properties[r], 'required field ' + r + ' missing');
});

test('prefilled career-site URLs parse as supported boards', () => {
    for (const url of input.properties.careerSiteUrls.prefill) {
        const parsed = parseSource(url);
        assert.ok(parsed && !parsed.error && parsed.ats !== 'unknown', url + ' -> ' + JSON.stringify(parsed));
    }
    const defaults = input.properties.careerSiteUrls.default;
    assert.ok(defaults.length > 0 && defaults.every((url) => parseSource(url)?.ats && parseSource(url).ats !== 'unknown'));
});

test('every input field is read by the code and documented in the README', () => {
    for (const name of Object.keys(input.properties)) {
        assert.ok(mainSrc.includes(name), name + ' is never read by src/main.js');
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

test('makeJob emits the dataset fields, and required fields are present', () => {
    const job = makeJob({ ats: 'greenhouse', jobId: '1', title: 'Engineer', jobUrl: 'https://example.com/job' });
    const props = dataset.fields.properties;
    for (const k of Object.keys(EMPTY_JOB)) assert.ok(props[k], 'makeJob field ' + k + ' missing from dataset schema');
    for (const k of Object.keys(job)) assert.ok(props[k], 'makeJob output ' + k + ' missing from dataset schema');
    for (const r of dataset.fields.required) assert.ok(job[r] != null, 'required field ' + r + ' is null');
    assert.equal(props.isNew.type, 'boolean');
});

test('sample output covers every overview column', () => {
    assert.ok(Array.isArray(sample) && sample.length >= 5, 'sample must contain real records');
    for (const f of dataset.views.overview.transformation.fields) {
        for (const rec of sample) assert.ok(f in rec, 'overview field ' + f + ' missing from a sample record');
    }
});

test('output schema links to the dataset view and RUN_SUMMARY', () => {
    assert.equal(output.actorOutputSchemaVersion, 1);
    assert.match(output.properties.jobs.template, /view=overview/);
    assert.match(output.properties.runSummary.template, /RUN_SUMMARY/);
});
