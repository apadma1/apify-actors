const NAMED_ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    rsquo: '’',
    lsquo: '‘',
    rdquo: '”',
    ldquo: '“',
    bull: '•',
    middot: '·',
    copy: '©',
    reg: '®',
    trade: '™',
    euro: '€',
    pound: '£',
};

export function decodeEntities(str) {
    if (!str) return str;
    return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
        if (code[0] === '#') {
            const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
            return Number.isFinite(n) ? String.fromCodePoint(n) : m;
        }
        return NAMED_ENTITIES[code.toLowerCase()] ?? m;
    });
}

/** Convert job-description HTML to readable plain text (keeps paragraphs & bullets). */
export function htmlToText(html) {
    if (!html) return null;
    let s = String(html);
    if (/&lt;\/?[a-z]/i.test(s)) s = decodeEntities(s); // Greenhouse double-encodes HTML
    s = s
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<li[^>]*>/gi, '\n• ')
        .replace(/<\/(p|div|h[1-6]|ul|ol|li|tr|section|article)>/gi, '\n')
        .replace(/<[^>]+>/g, '');
    s = decodeEntities(s)
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    return s || null;
}

export function toIso(value) {
    if (value === null || value === undefined || value === '') return null;
    const d = typeof value === 'number' ? new Date(value) : new Date(String(value));
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Workday shows "Posted Today", "Posted Yesterday", "Posted 3 Days Ago", "Posted 30+ Days Ago". */
export function workdayPostedOnToIso(postedOn, now = new Date()) {
    if (!postedOn) return { iso: null, approximate: false };
    const t = postedOn.toLowerCase();
    let days = null;
    if (t.includes('today')) days = 0;
    else if (t.includes('yesterday')) days = 1;
    else {
        const m = t.match(/(\d+)\+?\s*day/);
        if (m) days = Number(m[1]);
    }
    if (days === null) return { iso: null, approximate: false };
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days));
    return { iso: d.toISOString(), approximate: true, days, plus: t.includes('+') };
}

const INTERVAL_MAP = {
    year: 'year',
    yearly: 'year',
    annual: 'year',
    annually: 'year',
    'per-year-salary': 'year',
    '1 year': 'year',
    month: 'month',
    monthly: 'month',
    'per-month-salary': 'month',
    '1 month': 'month',
    week: 'week',
    weekly: 'week',
    '1 week': 'week',
    day: 'day',
    daily: 'day',
    '1 day': 'day',
    hour: 'hour',
    hourly: 'hour',
    'per-hour-wage': 'hour',
    '1 hour': 'hour',
};
export function normalizeInterval(v) {
    if (!v) return null;
    const k = String(v).toLowerCase().trim();
    return INTERVAL_MAP[k] ?? k;
}

export function classifyWorkplace({ text, isRemote, isHybrid } = {}) {
    if (isHybrid) return 'hybrid';
    const t = (text || '').toLowerCase();
    if (/hybrid/.test(t)) return 'hybrid';
    if (isRemote || /remote|work from home|telecommut|anywhere/.test(t)) return 'remote';
    if (/on-?site|office|in[- ]person/.test(t)) return 'onsite';
    return null;
}

export const EMPTY_JOB = Object.freeze({
    ats: null,
    company: null,
    companySlug: null,
    jobId: null,
    requisitionId: null,
    title: null,
    department: null,
    team: null,
    location: null,
    locations: [],
    country: null,
    workplaceType: null,
    isRemote: null,
    employmentType: null,
    postedAt: null,
    postedAtIsApproximate: false,
    updatedAt: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryInterval: null,
    salaryText: null,
    jobUrl: null,
    applyUrl: null,
    description: null,
    descriptionHtml: null,
    sourceUrl: null,
    scrapedAt: null,
});

export function makeJob(fields) {
    const job = { ...EMPTY_JOB, ...fields };
    job.locations = [...new Set((job.locations || []).filter(Boolean).map((l) => String(l).trim()))];
    if (!job.location && job.locations.length) job.location = job.locations[0];
    if (job.location && !job.locations.length) job.locations = [job.location];
    if (job.isRemote === null && job.workplaceType) job.isRemote = job.workplaceType === 'remote';
    for (const k of ['salaryMin', 'salaryMax']) {
        if (job[k] !== null && job[k] !== undefined) {
            const n = Number(job[k]);
            job[k] = Number.isFinite(n) ? n : null;
        }
    }
    job.scrapedAt = new Date().toISOString();
    return job;
}
