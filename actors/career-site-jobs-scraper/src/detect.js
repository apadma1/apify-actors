/**
 * Turns user input (career-site URL or "ats:slug" shorthand) into a source descriptor
 * { ats, slug, host?, site?, region?, sourceUrl }.
 */
const LOCALE_RE = /^[a-z]{2}(-[A-Za-z]{2,4})?$/;

export const SUPPORTED_ATS = ['workday', 'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'workable'];

export function parseSource(raw) {
    const input = String(raw || '').trim();
    if (!input) return null;

    // Shorthand: "greenhouse:airbnb", "lever:palantir", "workday:salesforce.wd12/External_Career_Site"
    const sh = input.match(/^(workday|greenhouse|lever|ashby|smartrecruiters|workable)\s*:\s*(\S+)$/i);
    if (sh && !/^https?:/i.test(sh[2])) {
        const ats = sh[1].toLowerCase();
        const val = sh[2];
        if (ats === 'workday') {
            const m = val.match(/^([^/.]+)\.(wd\d+)\/(.+)$/i);
            if (!m) return { error: 'Workday shorthand must look like workday:tenant.wd5/SiteName', input };
            return workday(m[1] + '.' + m[2] + '.myworkdayjobs.com', m[1], m[3].replace(/\/$/, ''), input);
        }
        return { ats, slug: val.replace(/\/$/, ''), sourceUrl: input, input };
    }

    let url;
    try {
        url = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
    } catch {
        return { error: 'Not a valid URL or ats:slug shorthand', input };
    }
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);

    // Workday: https://{tenant}.wd5.myworkdayjobs.com/{locale?}/{site}/...
    if (host.endsWith('.myworkdayjobs.com')) {
        const tenant = host.split('.')[0];
        const segs = parts.filter((p) => !LOCALE_RE.test(p));
        if (segs[0] === 'wday' && segs[1] === 'cxs') return workday(host, segs[2], segs[3], input);
        if (!segs[0])
            return {
                error: 'Workday URL must include the site name, e.g. https://salesforce.wd12.myworkdayjobs.com/External_Career_Site',
                input,
            };
        return workday(host, tenant, segs[0], input);
    }
    // Workday alt domain: https://wd3.myworkdaysite.com/recruiting/{tenant}/{site}
    if (host.endsWith('myworkdaysite.com')) {
        const segs = parts.filter((p) => !LOCALE_RE.test(p));
        const i = segs[0] === 'recruiting' ? 1 : 0;
        if (!segs[i] || !segs[i + 1])
            return { error: 'Workday site URL must look like https://wd3.myworkdaysite.com/recruiting/{tenant}/{site}', input };
        return workday(host, segs[i], segs[i + 1], input);
    }
    // Greenhouse
    if (/(^|\.)greenhouse\.io$/.test(host)) {
        const region = host.includes('.eu.') ? 'eu' : 'us';
        const forParam = url.searchParams.get('for');
        if (forParam) return { ats: 'greenhouse', slug: forParam, region, sourceUrl: input, input };
        if (host.startsWith('boards-api')) {
            const i = parts.indexOf('boards');
            if (i >= 0 && parts[i + 1]) return { ats: 'greenhouse', slug: parts[i + 1], region, sourceUrl: input, input };
        }
        const slug = parts.find((p) => p !== 'embed' && p !== 'job_board');
        if (slug) return { ats: 'greenhouse', slug, region, sourceUrl: input, input };
    }
    // Lever
    if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') {
        if (parts[0]) return { ats: 'lever', slug: parts[0], region: host.includes('.eu.') ? 'eu' : 'us', sourceUrl: input, input };
    }
    if (host === 'api.lever.co' || host === 'api.eu.lever.co') {
        const i = parts.indexOf('postings');
        if (i >= 0 && parts[i + 1])
            return { ats: 'lever', slug: parts[i + 1], region: host.includes('.eu.') ? 'eu' : 'us', sourceUrl: input, input };
    }
    // Ashby
    if (host === 'jobs.ashbyhq.com' && parts[0]) return { ats: 'ashby', slug: decodeURIComponent(parts[0]), sourceUrl: input, input };
    if (host === 'api.ashbyhq.com') {
        const i = parts.indexOf('job-board');
        if (i >= 0 && parts[i + 1]) return { ats: 'ashby', slug: parts[i + 1], sourceUrl: input, input };
    }
    // SmartRecruiters
    if (host === 'careers.smartrecruiters.com' || host === 'jobs.smartrecruiters.com') {
        if (parts[0]) return { ats: 'smartrecruiters', slug: parts[0], sourceUrl: input, input };
    }
    if (host === 'api.smartrecruiters.com') {
        const i = parts.indexOf('companies');
        if (i >= 0 && parts[i + 1]) return { ats: 'smartrecruiters', slug: parts[i + 1], sourceUrl: input, input };
    }
    // Workable
    if (host === 'apply.workable.com' && parts[0] && parts[0] !== 'j' && parts[0] !== 'api') {
        return { ats: 'workable', slug: parts[0], sourceUrl: input, input };
    }
    if (host.endsWith('.workable.com') && !['www', 'apply', 'jobs'].includes(host.split('.')[0])) {
        return { ats: 'workable', slug: host.split('.')[0], sourceUrl: input, input };
    }
    // Anything else: a company's own careers page – needs auto-detection.
    return { ats: 'unknown', sourceUrl: url.toString(), input };
}

function workday(host, tenant, site, input) {
    return { ats: 'workday', host, slug: tenant, site, sourceUrl: 'https://' + host + '/' + site, input };
}

/** Find the first known ATS board linked/embedded in a careers page's HTML. */
export function detectAtsInHtml(html, finalUrl) {
    if (finalUrl) {
        const direct = parseSource(finalUrl);
        if (direct && direct.ats !== 'unknown' && !direct.error) return direct;
    }
    const text = String(html || '').replace(/\\\//g, '/');
    const patterns = [
        /https?:\/\/[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?[A-Za-z0-9_-]+/,
        /https?:\/\/wd\d+\.myworkdaysite\.com\/recruiting\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+/,
        /https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/embed\/job_board(?:\/js)?\?for=[A-Za-z0-9_-]+/,
        /https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/(?!embed)[A-Za-z0-9_-]+/,
        /https?:\/\/boards-api(?:\.eu)?\.greenhouse\.io\/v1\/boards\/[A-Za-z0-9_-]+/,
        /https?:\/\/jobs(?:\.eu)?\.lever\.co\/[A-Za-z0-9_.-]+/,
        /https?:\/\/jobs\.ashbyhq\.com\/[A-Za-z0-9_.%-]+/,
        /https?:\/\/(?:careers|jobs)\.smartrecruiters\.com\/[A-Za-z0-9_-]+/,
        /https?:\/\/apply\.workable\.com\/[A-Za-z0-9_-]+/,
    ];
    for (const re of patterns) {
        const m = text.match(re);
        if (m) {
            const parsed = parseSource(m[0].replace(/&amp;/g, '&'));
            if (parsed && parsed.ats !== 'unknown' && !parsed.error) return parsed;
        }
    }
    return null;
}

export function sourceKey(src) {
    return [src.ats, src.host || src.region || '', src.slug, src.site || ''].join('|').toLowerCase();
}
