import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSource, detectAtsInHtml } from '../src/detect.js';
import { htmlToText, workdayPostedOnToIso } from '../src/normalize.js';

const cases = [
    ['https://boards.greenhouse.io/airbnb', { ats: 'greenhouse', slug: 'airbnb' }],
    ['https://job-boards.greenhouse.io/vercel/jobs/123', { ats: 'greenhouse', slug: 'vercel' }],
    ['https://boards.greenhouse.io/embed/job_board?for=figma', { ats: 'greenhouse', slug: 'figma' }],
    ['https://job-boards.eu.greenhouse.io/acme', { ats: 'greenhouse', slug: 'acme', region: 'eu' }],
    ['https://jobs.lever.co/palantir/abc', { ats: 'lever', slug: 'palantir' }],
    ['https://jobs.eu.lever.co/foo', { ats: 'lever', slug: 'foo', region: 'eu' }],
    ['https://jobs.ashbyhq.com/openai', { ats: 'ashby', slug: 'openai' }],
    ['https://careers.smartrecruiters.com/Ubisoft2', { ats: 'smartrecruiters', slug: 'Ubisoft2' }],
    ['https://apply.workable.com/huggingface/', { ats: 'workable', slug: 'huggingface' }],
    [
        'https://salesforce.wd12.myworkdayjobs.com/en-US/External_Career_Site/job/x',
        { ats: 'workday', slug: 'salesforce', site: 'External_Career_Site', host: 'salesforce.wd12.myworkdayjobs.com' },
    ],
    [
        'https://wd3.myworkdaysite.com/recruiting/acme/Careers',
        { ats: 'workday', slug: 'acme', site: 'Careers', host: 'wd3.myworkdaysite.com' },
    ],
    ['greenhouse:airbnb', { ats: 'greenhouse', slug: 'airbnb' }],
    ['workday:salesforce.wd12/External_Career_Site', { ats: 'workday', slug: 'salesforce', site: 'External_Career_Site' }],
    ['https://www.example.com/careers', { ats: 'unknown' }],
];
for (const [input, expected] of cases) {
    test('parseSource ' + input, () => {
        const got = parseSource(input);
        for (const [k, v] of Object.entries(expected)) assert.equal(got[k], v, k);
    });
}
test('workday site URL without site name is an error', () => assert.ok(parseSource('https://acme.wd1.myworkdayjobs.com/').error));
test('detects embedded ATS', () => {
    const html = '<a href="https:\\/\\/jobs.ashbyhq.com\\/notion">Jobs</a>';
    assert.equal(detectAtsInHtml(html, 'https://www.notion.so/careers').slug, 'notion');
});
test('htmlToText decodes Greenhouse double-encoded HTML', () => {
    assert.equal(
        htmlToText('&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;&lt;ul&gt;&lt;li&gt;One&lt;/li&gt;&lt;/ul&gt;'),
        'Hello & welcome\n\n• One',
    );
});
test('workday relative dates', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    assert.equal(workdayPostedOnToIso('Posted Today', now).iso, '2026-12-09T00:00:00.000Z');
    assert.equal(workdayPostedOnToIso('Posted 30+ Days Ago', now).iso, '2026-11-09T00:00:00.000Z');
});
