import { mapLimit } from './http.js';
import { htmlToText, toIso, workdayPostedOnToIso, normalizeInterval, classifyWorkplace, makeJob } from './normalize.js';

const EMPLOYMENT = { FullTime: 'Full-time', PartTime: 'Part-time', Intern: 'Internship', Contract: 'Contract', Temporary: 'Temporary' };

/**
 * Every adapter is an async generator yielding normalized jobs.
 * ctx = { http, includeDescription, includeHtml, accept(job) -> bool (list-level filter), searchTerms: string[], detailConcurrency, log }
 */

// ---------------- Greenhouse ----------------
export async function* greenhouse(src, ctx) {
    const host = src.region === 'eu' ? 'https://boards-api.eu.greenhouse.io' : 'https://boards-api.greenhouse.io';
    const data = await ctx.http.request(
        host + '/v1/boards/' + encodeURIComponent(src.slug) + '/jobs?content=' + (ctx.includeDescription ? 'true' : 'false'),
        { allow404: true },
    );
    if (!data) throw new Error('Greenhouse board "' + src.slug + '" not found');
    for (const j of data.jobs || []) {
        const wp = (j.metadata || []).find((m) => /workplace|remote/i.test(m.name || ''));
        const loc = j.location?.name || null;
        const offices = (j.offices || []).map((o) => o.location || o.name).filter(Boolean);
        const job = makeJob({
            ats: 'greenhouse',
            company: j.company_name || src.slug,
            companySlug: src.slug,
            jobId: String(j.id),
            requisitionId: j.requisition_id || null,
            title: j.title,
            department:
                (j.departments || [])
                    .map((d) => d.name)
                    .filter(Boolean)
                    .join(', ') || null,
            location: loc,
            locations: [loc, ...offices],
            workplaceType: classifyWorkplace({ text: (wp && typeof wp.value === 'string' ? wp.value : '') + ' ' + (loc || '') }),
            postedAt: toIso(j.first_published),
            updatedAt: toIso(j.updated_at),
            jobUrl: j.absolute_url,
            applyUrl: j.absolute_url,
            description: ctx.includeDescription ? htmlToText(j.content) : null,
            descriptionHtml: ctx.includeHtml && j.content ? decodeHtml(j.content) : null,
            sourceUrl: src.sourceUrl,
        });
        if (ctx.accept(job)) yield job;
    }
}

function decodeHtml(s) {
    return String(s)
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
}

function stopped(ctx) {
    return typeof ctx.shouldStop === 'function' && ctx.shouldStop();
}

/**
 * Yield list rows, fetching per-job details in batches of `detailConcurrency`.
 * Workday pages are 20 and SmartRecruiters pages are 100. Enriching the whole page
 * before the first yield ignores maxJobsPerCompany, so a 2-job run still downloaded
 * every detail on the page. Checking the cap between batches stops that.
 */
async function* withDetails(page, ctx, enrich) {
    if (!ctx.includeDescription) {
        yield* page;
        return;
    }
    const conc = Math.max(1, ctx.detailConcurrency || 1);
    for (let i = 0; i < page.length; i += conc) {
        if (stopped(ctx)) return;
        const chunk = page.slice(i, i + conc);
        const enriched = await mapLimit(chunk, conc, async (job) => {
            if (stopped(ctx)) return job;
            return enrich(job);
        });
        for (const job of enriched) {
            if (stopped(ctx)) return;
            yield job;
        }
    }
}

// ---------------- Lever ----------------
export async function* lever(src, ctx) {
    const host = src.region === 'eu' ? 'https://api.eu.lever.co' : 'https://api.lever.co';
    const pageSize = 100;
    for (let skip = 0; ; skip += pageSize) {
        const data = await ctx.http.request(
            host + '/v0/postings/' + encodeURIComponent(src.slug) + '?mode=json&skip=' + skip + '&limit=' + pageSize,
            { allow404: true },
        );
        if (data === null) throw new Error('Lever site "' + src.slug + '" not found');
        if (!Array.isArray(data)) throw new Error('Unexpected Lever response for "' + src.slug + '"');
        for (const j of data) {
            const c = j.categories || {};
            const sal = j.salaryRange || null;
            const lists = (j.lists || []).map((l) => (l.text ? l.text + '\n' : '') + (htmlToText(l.content) || '')).join('\n\n');
            const descText = [j.descriptionPlain, lists, j.additionalPlain].filter(Boolean).join('\n\n').trim();
            const job = makeJob({
                ats: 'lever',
                company: src.slug,
                companySlug: src.slug,
                jobId: j.id,
                title: j.text,
                department: c.department || null,
                team: c.team || null,
                location: c.location || null,
                locations: c.allLocations || [c.location],
                country: j.country || null,
                workplaceType:
                    j.workplaceType && j.workplaceType !== 'unspecified'
                        ? j.workplaceType === 'onsite'
                            ? 'onsite'
                            : j.workplaceType
                        : classifyWorkplace({ text: c.location }),
                employmentType: c.commitment || null,
                postedAt: toIso(j.createdAt),
                salaryMin: sal?.min ?? null,
                salaryMax: sal?.max ?? null,
                salaryCurrency: sal?.currency || null,
                salaryInterval: normalizeInterval(sal?.interval),
                salaryText: j.salaryDescriptionPlain?.trim() || null,
                jobUrl: j.hostedUrl,
                applyUrl: j.applyUrl,
                description: ctx.includeDescription ? descText || null : null,
                descriptionHtml: ctx.includeHtml
                    ? [j.description, ...(j.lists || []).map((l) => '<h3>' + l.text + '</h3><ul>' + l.content + '</ul>'), j.additional]
                          .filter(Boolean)
                          .join('\n')
                    : null,
                sourceUrl: src.sourceUrl,
            });
            if (ctx.accept(job)) yield job;
        }
        if (data.length < pageSize) break;
    }
}

// ---------------- Ashby ----------------
export async function* ashby(src, ctx) {
    const data = await ctx.http.request(
        'https://api.ashbyhq.com/posting-api/job-board/' + encodeURIComponent(src.slug) + '?includeCompensation=true',
        { allow404: true },
    );
    if (!data || !Array.isArray(data.jobs)) throw new Error('Ashby job board "' + src.slug + '" not found');
    for (const j of data.jobs) {
        if (j.isListed === false) continue;
        const comp = j.compensation || {};
        const salary =
            (comp.summaryComponents || []).find((c) => c.compensationType === 'Salary') ||
            (comp.compensationTiers || []).flatMap((t) => t.components || []).find((c) => c.compensationType === 'Salary');
        const addr = j.address?.postalAddress || {};
        const job = makeJob({
            ats: 'ashby',
            company: src.slug,
            companySlug: src.slug,
            jobId: j.id,
            title: j.title,
            department: j.department || null,
            team: j.team || null,
            location: j.location || null,
            locations: [j.location, ...(j.secondaryLocations || []).map((l) => l.location)],
            country: addr.addressCountry || null,
            workplaceType: j.workplaceType
                ? String(j.workplaceType).toLowerCase().replace('onsite', 'onsite')
                : j.isRemote
                  ? 'remote'
                  : null,
            isRemote: typeof j.isRemote === 'boolean' ? j.isRemote : null,
            employmentType: EMPLOYMENT[j.employmentType] || j.employmentType || null,
            postedAt: toIso(j.publishedAt),
            salaryMin: salary?.minValue ?? null,
            salaryMax: salary?.maxValue ?? null,
            salaryCurrency: salary?.currencyCode || null,
            salaryInterval: normalizeInterval(salary?.interval),
            salaryText: comp.compensationTierSummary || comp.scrapeableCompensationSalarySummary || null,
            jobUrl: j.jobUrl,
            applyUrl: j.applyUrl,
            description: ctx.includeDescription ? j.descriptionPlain?.trim() || htmlToText(j.descriptionHtml) : null,
            descriptionHtml: ctx.includeHtml ? j.descriptionHtml || null : null,
            sourceUrl: src.sourceUrl,
        });
        if (ctx.accept(job)) yield job;
    }
}

// ---------------- SmartRecruiters ----------------
export async function* smartrecruiters(src, ctx) {
    const base = 'https://api.smartrecruiters.com/v1/companies/' + encodeURIComponent(src.slug) + '/postings';
    const pageSize = 100;
    let total = Infinity;
    for (let offset = 0; offset < total; offset += pageSize) {
        const data = await ctx.http.request(base + '?limit=' + pageSize + '&offset=' + offset, { allow404: true });
        if (!data) throw new Error('SmartRecruiters company "' + src.slug + '" not found');
        total = data.totalFound ?? 0;
        if (offset === 0 && total === 0)
            ctx.log.warning('SmartRecruiters company "' + src.slug + '" has no open postings (identifier is case-sensitive).');
        const page = (data.content || [])
            .map((j) => {
                const l = j.location || {};
                return makeJob({
                    ats: 'smartrecruiters',
                    company: j.company?.name || src.slug,
                    companySlug: src.slug,
                    jobId: String(j.id),
                    requisitionId: j.refNumber || null,
                    title: j.name,
                    department: j.department?.label || null,
                    team: j.function?.label || null,
                    location: l.fullLocation || [l.city, l.region, l.country].filter(Boolean).join(', ') || null,
                    country: l.country ? l.country.toUpperCase() : null,
                    workplaceType: l.hybrid ? 'hybrid' : l.remote ? 'remote' : 'onsite',
                    isRemote: !!l.remote,
                    employmentType: j.typeOfEmployment?.label || null,
                    postedAt: toIso(j.releasedDate),
                    jobUrl: 'https://jobs.smartrecruiters.com/' + src.slug + '/' + j.id,
                    applyUrl: 'https://jobs.smartrecruiters.com/' + src.slug + '/' + j.id,
                    sourceUrl: src.sourceUrl,
                });
            })
            .filter((job) => ctx.accept(job));
        if (!page.length && !(data.content || []).length) break;
        for await (const job of withDetails(page, ctx, async (job) => {
            try {
                const d = await ctx.http.request(base + '/' + job.jobId);
                const sections = Object.values(d?.jobAd?.sections || {});
                const html = sections
                    .filter((s) => s?.text)
                    .map((s) => '<h3>' + (s.title || '') + '</h3>' + s.text)
                    .join('\n');
                job.description = htmlToText(html);
                if (ctx.includeHtml) job.descriptionHtml = html || null;
                if (d?.postingUrl) job.jobUrl = d.postingUrl;
                if (d?.applyUrl) job.applyUrl = d.applyUrl;
            } catch (err) {
                ctx.log.warning('SmartRecruiters detail failed for ' + job.jobId + ': ' + err.message);
            }
            return job;
        })) {
            yield job;
        }
        if (stopped(ctx)) return;
    }
}

// ---------------- Workable ----------------
export async function* workable(src, ctx) {
    const data = await ctx.http.request(
        'https://apply.workable.com/api/v1/widget/accounts/' +
            encodeURIComponent(src.slug) +
            '?details=' +
            (ctx.includeDescription ? 'true' : 'false'),
        { allow404: true },
    );
    if (!data || !Array.isArray(data.jobs)) throw new Error('Workable account "' + src.slug + '" not found');
    for (const j of data.jobs) {
        const locs = (j.locations || []).filter((l) => !l.hidden).map((l) => [l.city, l.region, l.country].filter(Boolean).join(', '));
        const job = makeJob({
            ats: 'workable',
            company: data.name || src.slug,
            companySlug: src.slug,
            jobId: j.shortcode,
            requisitionId: j.code || null,
            title: j.title,
            department: j.department || null,
            team: j.function || null,
            location: [j.city, j.state, j.country].filter(Boolean).join(', ') || locs[0] || null,
            locations: locs,
            country: j.locations?.[0]?.countryCode || null,
            workplaceType: j.telecommuting ? 'remote' : classifyWorkplace({ text: j.title }),
            isRemote: !!j.telecommuting,
            employmentType: j.employment_type || null,
            postedAt: toIso(j.published_on || j.created_at),
            jobUrl: j.url || j.shortlink,
            applyUrl: j.application_url || null,
            description: ctx.includeDescription ? htmlToText(j.description) : null,
            descriptionHtml: ctx.includeHtml ? j.description || null : null,
            sourceUrl: src.sourceUrl,
        });
        if (ctx.accept(job)) yield job;
    }
}

// ---------------- Workday ----------------
export async function* workday(src, ctx) {
    const api = 'https://' + src.host + '/wday/cxs/' + src.slug + '/' + src.site;
    const pageSize = 20; // Workday rejects larger pages
    const searches = ctx.searchTerms.length ? ctx.searchTerms : [''];
    const seen = new Set();
    for (const searchText of searches) {
        let total = null;
        for (let offset = 0; total === null || offset < total; offset += pageSize) {
            const data = await ctx.http.request(api + '/jobs', {
                method: 'POST',
                json: { appliedFacets: {}, limit: pageSize, offset, searchText },
            });
            if (total === null) total = Math.min(data?.total ?? 0, 10_000);
            const postings = data?.jobPostings || [];
            const fresh = postings.filter((p) => p.externalPath && !seen.has(p.externalPath));
            if (!fresh.length) break; // end of list, or Workday wrapped around past its paging cap
            fresh.forEach((p) => seen.add(p.externalPath));
            const page = fresh
                .map((p) => {
                    const posted = workdayPostedOnToIso(p.postedOn);
                    return makeJob({
                        ats: 'workday',
                        company: src.slug,
                        companySlug: src.slug,
                        jobId: (p.bulletFields || [])[0] || p.externalPath.split('_').pop(),
                        requisitionId: (p.bulletFields || [])[0] || null,
                        title: p.title,
                        location: p.locationsText || null,
                        workplaceType: classifyWorkplace({ text: p.locationsText }),
                        postedAt: posted.iso,
                        postedAtIsApproximate: posted.approximate,
                        jobUrl: 'https://' + src.host + '/' + src.site + p.externalPath,
                        applyUrl: 'https://' + src.host + '/' + src.site + p.externalPath + '/apply',
                        sourceUrl: src.sourceUrl,
                        _externalPath: p.externalPath,
                    });
                })
                .filter((job) => ctx.accept(job));
            for await (const job of withDetails(page, ctx, async (job) => {
                try {
                    const d = await ctx.http.request(api + job._externalPath);
                    const info = d?.jobPostingInfo || {};
                    job.jobId = info.jobReqId || job.jobId;
                    job.requisitionId = info.jobReqId || job.requisitionId;
                    job.company = (d?.hiringOrganization?.name || '').replace(/^\d+\s+/, '').trim() || job.company;
                    job.location = info.location || job.location;
                    job.locations = [info.location, ...(info.additionalLocations || [])].filter(Boolean);
                    job.country = info.jobRequisitionLocation?.country?.alpha2Code || info.country?.descriptor || null;
                    job.employmentType = info.timeType || null;
                    if (info.remoteType) job.workplaceType = classifyWorkplace({ text: info.remoteType }) || job.workplaceType;
                    job.isRemote = job.workplaceType ? job.workplaceType === 'remote' : null;
                    if (info.startDate) {
                        job.postedAt = toIso(info.startDate);
                        job.postedAtIsApproximate = false;
                    }
                    if (info.externalUrl) job.jobUrl = info.externalUrl;
                    job.description = htmlToText(info.jobDescription);
                    if (ctx.includeHtml) job.descriptionHtml = info.jobDescription || null;
                } catch (err) {
                    ctx.log.warning('Workday detail failed for ' + job.jobUrl + ': ' + err.message);
                }
                return job;
            })) {
                delete job._externalPath;
                yield job;
            }
            if (stopped(ctx)) return;
        }
    }
}

export const ADAPTERS = { greenhouse, lever, ashby, smartrecruiters, workable, workday };
