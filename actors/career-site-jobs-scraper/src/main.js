import { createHash } from 'node:crypto';
import { Actor, log } from 'apify';
import { HttpClient, mapLimit } from './http.js';
import { parseSource, detectAtsInHtml, sourceKey, SUPPORTED_ATS } from './detect.js';
import { ADAPTERS } from './ats.js';

const CHARGE_EVENT = 'job';
const MONITOR_STORE = 'career-site-jobs-monitor';
const MAX_SEEN_IDS = 50_000;

await Actor.init();

try {
    const input = (await Actor.getInput()) ?? {};
    const {
        careerSiteUrls = [],
        keywords = [],
        excludeKeywords = [],
        locations = [],
        remoteOnly = false,
        postedWithinDays = 0,
        maxJobsPerCompany = 200,
        maxTotalJobs = 0,
        includeDescription = true,
        includeDescriptionHtml = false,
        onlyNewJobs = false,
        monitorId = '',
        maxConcurrency = 5,
        maxRequestsPerMinute = 120,
        proxyConfiguration,
    } = input;

    const rawSources = (Array.isArray(careerSiteUrls) ? careerSiteUrls : [careerSiteUrls])
        .map((s) => (typeof s === 'string' ? s : s?.url))
        .filter(Boolean);
    if (!rawSources.length) {
        await Actor.fail('Input "careerSiteUrls" is empty. Add at least one career-site URL, e.g. https://boards.greenhouse.io/airbnb');
    }

    let proxy;
    if (proxyConfiguration?.useApifyProxy || proxyConfiguration?.proxyUrls?.length) {
        try {
            proxy = await Actor.createProxyConfiguration(proxyConfiguration);
        } catch (err) {
            log.warning(
                'Could not set up proxy (' + err.message + '). Continuing without a proxy – the job APIs used here rarely need one.',
            );
        }
    }
    const http = new HttpClient({ proxyConfiguration: proxy, maxConcurrency, maxRequestsPerMinute });

    // ---------- Filters ----------
    const lc = (arr) =>
        (Array.isArray(arr) ? arr : String(arr || '').split(',')).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    const kw = lc(keywords);
    const exKw = lc(excludeKeywords);
    const locs = lc(locations);
    const cutoff = postedWithinDays > 0 ? Date.now() - postedWithinDays * 86_400_000 : null;

    /** lenient = list-level check where some fields may still be unknown. */
    function accept(job, lenient = true) {
        const hay = ((job.title || '') + ' ' + (job.department || '') + ' ' + (job.team || '')).toLowerCase();
        if (kw.length && !kw.some((k) => hay.includes(k))) return false;
        if (exKw.length && exKw.some((k) => (job.title || '').toLowerCase().includes(k))) return false;
        if (locs.length) {
            const lh = [job.location, ...(job.locations || []), job.country, job.workplaceType].filter(Boolean).join(' | ').toLowerCase();
            if (!locs.some((l) => lh.includes(l))) return false;
        }
        if (remoteOnly) {
            const remote = job.isRemote === true || job.workplaceType === 'remote';
            if (!remote && !(lenient && job.isRemote === null && job.workplaceType === null)) return false;
        }
        if (cutoff && job.postedAt) {
            // Workday dates like "30+ days ago" are approximate; give them one day of slack.
            const slack = job.postedAtIsApproximate ? 86_400_000 : 0;
            if (new Date(job.postedAt).getTime() + slack < cutoff) return false;
        }
        return true;
    }

    // ---------- Monitoring state ----------
    const monitorStore = onlyNewJobs ? await Actor.openKeyValueStore(MONITOR_STORE) : null;
    const stateKey = (src) =>
        'seen-' +
        createHash('sha1')
            .update((monitorId || 'default') + '|' + sourceKey(src))
            .digest('hex')
            .slice(0, 24);

    // ---------- Resolve sources (auto-detect ATS on custom careers pages) ----------
    const summary = { startedAt: new Date().toISOString(), sources: [], totalJobs: 0, stoppedBecause: null };
    const resolved = await mapLimit(rawSources, Math.min(5, maxConcurrency), async (raw) => {
        const parsed = parseSource(raw);
        if (!parsed || parsed.error) return { input: raw, error: parsed?.error || 'Unrecognized input' };
        if (parsed.ats !== 'unknown') return parsed;
        try {
            const { text, finalUrl } = await http.request(parsed.sourceUrl, { responseType: 'text' });
            const found = detectAtsInHtml(text, finalUrl);
            if (found) {
                log.info('Detected ' + found.ats + ' board "' + found.slug + '" on ' + raw);
                return { ...found, sourceUrl: raw, input: raw };
            }
            return {
                input: raw,
                error: 'Could not find a supported ATS (' + SUPPORTED_ATS.join(', ') + ') on this page. Paste the job-board URL directly.',
            };
        } catch (err) {
            return { input: raw, error: 'Failed to load careers page: ' + err.message };
        }
    });

    const unique = new Map();
    for (const s of resolved) {
        if (s.error) {
            log.warning('Skipping "' + s.input + '": ' + s.error);
            summary.sources.push({ input: s.input, status: 'skipped', error: s.error, jobs: 0 });
            continue;
        }
        if (!unique.has(sourceKey(s))) unique.set(sourceKey(s), s);
    }

    let totalPushed = 0;
    let stopAll = false;
    const shouldStopAll = () => stopAll || (maxTotalJobs > 0 && totalPushed >= maxTotalJobs);

    await Actor.setStatusMessage('Scraping ' + unique.size + ' career site(s)…');

    await mapLimit([...unique.values()], Math.max(1, Math.min(3, maxConcurrency)), async (src) => {
        const entry = { input: src.input, ats: src.ats, company: src.slug, status: 'ok', jobs: 0, skippedAlreadySeen: 0 };
        summary.sources.push(entry);
        if (shouldStopAll()) {
            entry.status = 'not-started';
            return;
        }

        const seenBefore = new Set(monitorStore ? (await monitorStore.getValue(stateKey(src))) || [] : []);
        const seenNow = new Set();
        let count = 0;
        const ctx = {
            http,
            log,
            includeDescription,
            includeHtml: includeDescription && includeDescriptionHtml,
            accept: (job) => accept(job, true),
            searchTerms: src.ats === 'workday' ? kw : [],
            detailConcurrency: Math.max(1, Math.min(5, maxConcurrency)),
            shouldStop: () => shouldStopAll() || (maxJobsPerCompany > 0 && count >= maxJobsPerCompany),
        };
        try {
            for await (const job of ADAPTERS[src.ats](src, ctx)) {
                if (ctx.shouldStop()) break;
                if (!accept(job, false)) continue;
                const id = job.ats + ':' + job.companySlug + ':' + job.jobId;
                if (seenNow.has(id)) continue;
                seenNow.add(id);
                if (monitorStore) {
                    job.isNew = !seenBefore.has(id);
                    if (!job.isNew) {
                        entry.skippedAlreadySeen++;
                        continue;
                    }
                }
                const charge = await Actor.pushData(job, CHARGE_EVENT);
                count++;
                totalPushed++;
                if (charge?.eventChargeLimitReached) {
                    stopAll = true;
                    summary.stoppedBecause = 'Maximum cost per run reached';
                    log.info('Maximum cost per run reached – stopping gracefully.');
                    break;
                }
            }
        } catch (err) {
            entry.status = 'failed';
            entry.error = err.message;
            log.error('Failed to scrape ' + src.ats + ' "' + src.slug + '": ' + err.message);
        }
        entry.jobs = count;
        if (monitorStore && entry.status === 'ok') {
            const merged = [...new Set([...seenNow, ...seenBefore])].slice(0, MAX_SEEN_IDS);
            await monitorStore.setValue(stateKey(src), merged);
        }
        log.info(
            src.ats +
                ' / ' +
                src.slug +
                ': ' +
                count +
                ' job(s) saved' +
                (entry.skippedAlreadySeen ? ', ' + entry.skippedAlreadySeen + ' already seen' : ''),
        );
        await Actor.setStatusMessage('Saved ' + totalPushed + ' jobs so far…');
    });

    if (!summary.stoppedBecause && maxTotalJobs > 0 && totalPushed >= maxTotalJobs) summary.stoppedBecause = 'maxTotalJobs reached';
    summary.totalJobs = totalPushed;
    summary.finishedAt = new Date().toISOString();
    summary.http = http.stats;
    await Actor.setValue('RUN_SUMMARY', summary);

    const failed = summary.sources.filter((s) => s.status !== 'ok' && s.status !== 'not-started');
    const okCount = summary.sources.length - failed.length;
    if (okCount === 0) {
        await Actor.fail('No career site could be scraped. See RUN_SUMMARY in the key-value store for details.');
    } else {
        const msg =
            'Done: ' +
            totalPushed +
            ' job(s) from ' +
            okCount +
            ' career site(s)' +
            (failed.length ? ', ' + failed.length + ' failed/skipped (see RUN_SUMMARY)' : '') +
            '.';
        await Actor.exit(msg);
    }
} catch (err) {
    log.exception(err, 'Unexpected error');
    await Actor.fail('Unexpected error: ' + err.message);
}
