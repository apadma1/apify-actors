import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greenhouse, lever, ashby, smartrecruiters, workable, workday } from '../src/ats.js';
import { parseSource } from '../src/detect.js';

function fakeHttp(handler) {
    const calls = [];
    return {
        calls,
        async request(url, opts = {}) {
            calls.push({ url, method: opts.method || 'GET' });
            return handler(url, opts);
        },
    };
}

/** Mirror main.js: the cap increments only after a yielded job is accepted. */
async function collect(iterable, ctx, max) {
    let count = 0;
    ctx.shouldStop = () => count >= max;
    const jobs = [];
    for await (const job of iterable) {
        if (ctx.shouldStop()) break;
        jobs.push(job);
        count++;
    }
    return jobs;
}

function ctx(http, extra = {}) {
    return {
        http,
        log: { warning() {}, info() {} },
        includeDescription: true,
        includeHtml: false,
        accept: () => true,
        searchTerms: [],
        detailConcurrency: 1,
        shouldStop: () => false,
        ...extra,
    };
}

test('greenhouse maps board JSON, including double-encoded HTML', async () => {
    const http = fakeHttp(() => ({
        jobs: [
            {
                id: 42,
                title: 'Engineer',
                company_name: 'Acme',
                absolute_url: 'https://boards.greenhouse.io/acme/jobs/42',
                location: { name: 'Remote - US' },
                first_published: '2026-01-02T03:04:05Z',
                content: '&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;',
                metadata: [{ name: 'Workplace Type', value: 'Remote' }],
            },
        ],
    }));
    const c = ctx(http);
    const jobs = await collect(greenhouse(parseSource('https://boards.greenhouse.io/acme'), c), c, 10);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].company, 'Acme');
    assert.equal(jobs[0].jobId, '42');
    assert.equal(jobs[0].workplaceType, 'remote');
    assert.equal(jobs[0].description, 'Hello & welcome');
    assert.equal(jobs[0].postedAt, '2026-01-02T03:04:05.000Z');
});

test('greenhouse 404 is a clear error', async () => {
    const http = fakeHttp(() => null);
    const c = ctx(http);
    await assert.rejects(() => collect(greenhouse(parseSource('greenhouse:missing'), c), c, 5), /Greenhouse board "missing" not found/);
});

test('lever maps salary and pages until a short page', async () => {
    const http = fakeHttp((url) => {
        const skip = Number(new URL(url).searchParams.get('skip'));
        if (skip === 0) {
            return [
                {
                    id: 'abc',
                    text: 'Designer',
                    categories: { department: 'Design', location: 'NYC', commitment: 'Full-time' },
                    salaryRange: { min: 100000, max: 140000, currency: 'USD', interval: 'per-year-salary' },
                    descriptionPlain: 'Make things',
                    hostedUrl: 'https://jobs.lever.co/acme/abc',
                    applyUrl: 'https://jobs.lever.co/acme/abc/apply',
                    createdAt: 1767225600000,
                },
            ];
        }
        return [];
    });
    const c = ctx(http);
    const jobs = await collect(lever(parseSource('https://jobs.lever.co/acme'), c), c, 10);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].salaryMin, 100000);
    assert.equal(jobs[0].salaryMax, 140000);
    assert.equal(jobs[0].salaryInterval, 'year');
    assert.equal(jobs[0].department, 'Design');
    assert.equal(http.calls.length, 1);
});

test('ashby maps compensation and skips unlisted jobs', async () => {
    const http = fakeHttp(() => ({
        jobs: [
            { id: 'hidden', title: 'Secret', isListed: false },
            {
                id: 'pub',
                title: 'PM',
                department: 'Product',
                location: 'San Francisco',
                isRemote: false,
                workplaceType: 'Hybrid',
                employmentType: 'FullTime',
                publishedAt: '2026-06-01T00:00:00.000Z',
                jobUrl: 'https://jobs.ashbyhq.com/acme/pub',
                applyUrl: 'https://jobs.ashbyhq.com/acme/pub/apply',
                descriptionPlain: 'Ship it',
                compensation: {
                    compensationTierSummary: '$200K – $240K',
                    summaryComponents: [
                        { compensationType: 'Salary', minValue: 200000, maxValue: 240000, currencyCode: 'USD', interval: 'year' },
                    ],
                },
            },
        ],
    }));
    const c = ctx(http);
    const jobs = await collect(ashby(parseSource('https://jobs.ashbyhq.com/acme'), c), c, 10);
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].jobId, 'pub');
    assert.equal(jobs[0].salaryMin, 200000);
    assert.equal(jobs[0].salaryText, '$200K – $240K');
    assert.equal(jobs[0].employmentType, 'Full-time');
    assert.equal(jobs[0].workplaceType, 'hybrid');
});

test('workable maps the widget feed', async () => {
    const http = fakeHttp(() => ({
        name: 'Hugging Face',
        jobs: [
            {
                shortcode: 'ABC123',
                title: 'Engineer',
                department: 'Open Source',
                city: 'Paris',
                state: 'Île-de-France',
                country: 'France',
                telecommuting: true,
                employment_type: 'Full-time',
                published_on: '2026-05-29',
                url: 'https://apply.workable.com/j/ABC123',
                application_url: 'https://apply.workable.com/j/ABC123/apply',
                description: '<p>Build models</p>',
                locations: [{ city: 'Paris', region: 'Île-de-France', country: 'France', countryCode: 'FR', hidden: false }],
            },
        ],
    }));
    const c = ctx(http);
    const jobs = await collect(workable(parseSource('https://apply.workable.com/huggingface'), c), c, 10);
    assert.equal(jobs[0].company, 'Hugging Face');
    assert.equal(jobs[0].jobId, 'ABC123');
    assert.equal(jobs[0].isRemote, true);
    assert.equal(jobs[0].country, 'FR');
    assert.equal(jobs[0].description, 'Build models');
    assert.match(http.calls[0].url, /details=true/);
});

test('smartrecruiters stops detail fetches at maxJobsPerCompany', async () => {
    const postings = Array.from({ length: 8 }, (_, i) => ({
        id: 'job' + i,
        name: 'Role ' + i,
        company: { name: 'Ubisoft' },
        location: { city: 'Lyon', country: 'fr', remote: false },
        releasedDate: '2026-12-01T00:00:00.000Z',
    }));
    const http = fakeHttp((url) => {
        if (url.includes('?')) return { totalFound: 8, content: postings };
        const id = url.split('/').pop();
        return {
            jobAd: { sections: { a: { title: 'About', text: '<p>Desc ' + id + '</p>' } } },
            postingUrl: 'https://jobs.smartrecruiters.com/Ubisoft2/' + id,
        };
    });
    const c = ctx(http, { detailConcurrency: 1 });
    const jobs = await collect(smartrecruiters(parseSource('https://careers.smartrecruiters.com/Ubisoft2'), c), c, 2);
    const details = http.calls.filter((call) => !call.url.includes('?'));
    assert.equal(jobs.length, 2);
    assert.equal(details.length, 2);
    assert.equal(jobs[0].description, 'About\nDesc job0');
    assert.equal(jobs[0].company, 'Ubisoft');
    assert.equal(jobs[1].jobId, 'job1');
});

test('smartrecruiters detail concurrency overshoots by at most one batch, not the whole page', async () => {
    const postings = Array.from({ length: 30 }, (_, i) => ({
        id: String(i),
        name: 'Role ' + i,
        location: { city: 'Paris', country: 'fr' },
    }));
    const http = fakeHttp((url) => (url.includes('?') ? { totalFound: 30, content: postings } : { jobAd: { sections: {} } }));
    const c = ctx(http, { detailConcurrency: 4 });
    const jobs = await collect(smartrecruiters(parseSource('smartrecruiters:Ubisoft2'), c), c, 2);
    const details = http.calls.filter((call) => !call.url.includes('?'));
    assert.equal(jobs.length, 2);
    assert.equal(details.length, 4);
});

test('smartrecruiters without descriptions does not call the detail endpoint', async () => {
    const http = fakeHttp(() => ({
        totalFound: 3,
        content: [
            { id: '1', name: 'A' },
            { id: '2', name: 'B' },
            { id: '3', name: 'C' },
        ],
    }));
    const c = ctx(http, { includeDescription: false });
    const jobs = await collect(smartrecruiters(parseSource('smartrecruiters:acme'), c), c, 2);
    assert.equal(jobs.length, 2);
    assert.equal(http.calls.length, 1);
});

test('workday stops detail fetches at the cap and does not leak the internal path', async () => {
    const postings = Array.from({ length: 6 }, (_, i) => ({
        title: 'Role ' + i,
        externalPath: '/job/City/Role_' + i,
        locationsText: 'Indiana - Remote',
        postedOn: 'Posted Today',
        bulletFields: ['JR' + i],
    }));
    const http = fakeHttp((url) => {
        if (url.endsWith('/jobs')) return { total: 6, jobPostings: postings };
        const id = url.split('_').pop();
        return {
            hiringOrganization: { name: '1 Salesforce, Inc.' },
            jobPostingInfo: {
                jobReqId: 'JR' + id,
                location: 'Indiana - Remote',
                remoteType: 'Remote',
                startDate: '2026-12-10',
                timeType: 'Full time',
                jobDescription: '<p>Hello ' + id + '</p>',
                externalUrl: 'https://salesforce.wd12.myworkdayjobs.com/job/' + id,
                jobRequisitionLocation: { country: { alpha2Code: 'US' } },
            },
        };
    });
    const c = ctx(http, { detailConcurrency: 1 });
    const src = parseSource('https://salesforce.wd12.myworkdayjobs.com/en-US/External_Career_Site');
    const jobs = await collect(workday(src, c), c, 2);
    const details = http.calls.filter((call) => call.method === 'GET');
    assert.equal(jobs.length, 2);
    assert.equal(details.length, 2);
    assert.equal(http.calls.filter((call) => call.method === 'POST').length, 1);
    assert.equal(jobs[0].company, 'Salesforce, Inc.');
    assert.equal(jobs[0].country, 'US');
    assert.equal(jobs[0].workplaceType, 'remote');
    assert.equal(jobs[0].postedAtIsApproximate, false);
    assert.equal(jobs[0].description, 'Hello 0');
    assert.equal(jobs[0]._externalPath, undefined);
});
