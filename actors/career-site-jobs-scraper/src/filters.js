const DAY_MS = 86_400_000;

const toLowerList = (value) =>
    (Array.isArray(value) ? value : String(value || '').split(',')).map((s) => String(s).trim().toLowerCase()).filter(Boolean);

/** Pure view of the job filters. `now` is injectable so date filters can be unit-tested. */
export function normalizeJobFilters(input = {}, now = Date.now()) {
    const postedWithinDays = Number(input.postedWithinDays) || 0;
    return {
        keywords: toLowerList(input.keywords),
        excludeKeywords: toLowerList(input.excludeKeywords),
        locations: toLowerList(input.locations),
        remoteOnly: !!input.remoteOnly,
        cutoff: postedWithinDays > 0 ? now - postedWithinDays * DAY_MS : null,
    };
}

/**
 * Remote-only means the workplace is remote.
 * Ashby and SmartRecruiters set `isRemote` on hybrid roles too; those stay out of a remote-only run.
 * When the workplace is still unknown, `isRemote` is the fallback.
 */
export function isRemoteOnlyJob(job) {
    if (job.workplaceType === 'remote') return true;
    if (job.workplaceType === 'hybrid' || job.workplaceType === 'onsite') return false;
    return job.isRemote === true;
}

/**
 * @param {object} job
 * @param {ReturnType<typeof normalizeJobFilters>} filters
 * @param {boolean} [lenient] list-level check where location and workplace may still be unknown
 */
export function matchesJobFilters(job, filters, lenient = true) {
    const hay = ((job.title || '') + ' ' + (job.department || '') + ' ' + (job.team || '')).toLowerCase();
    if (filters.keywords.length && !filters.keywords.some((k) => hay.includes(k))) return false;
    if (filters.excludeKeywords.length && filters.excludeKeywords.some((k) => (job.title || '').toLowerCase().includes(k))) return false;
    if (filters.locations.length) {
        const lh = [job.location, ...(job.locations || []), job.country, job.workplaceType].filter(Boolean).join(' | ').toLowerCase();
        if (!filters.locations.some((l) => lh.includes(l))) return false;
    }
    if (filters.remoteOnly) {
        const unknown = job.isRemote == null && job.workplaceType == null;
        if (!isRemoteOnlyJob(job) && !(lenient && unknown)) return false;
    }
    if (filters.cutoff && job.postedAt) {
        // Workday dates like "30+ days ago" are approximate; give them one day of slack.
        const slack = job.postedAtIsApproximate ? DAY_MS : 0;
        if (new Date(job.postedAt).getTime() + slack < filters.cutoff) return false;
    }
    return true;
}
