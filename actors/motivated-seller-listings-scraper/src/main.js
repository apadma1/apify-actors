import { createHash } from 'node:crypto';
import { Actor, log } from 'apify';
import { HttpClient, HttpError } from './http.js';
import { parseLocations } from './locations.js';
import { normalizeInput, rejectReason } from './filters.js';
import { searchListings, SearchError } from './realtor.js';
import { normalizeRealtor } from './normalize.js';
import { scoreListing, KEYWORD_SIGNALS, customKeywordMatchers } from './scoring.js';
import { diffListing, mergeState, historyToOutput } from './monitor.js';

const CHARGE_EVENT = 'listing';
const MONITOR_STORE = 'motivated-seller-monitor';

/** Build the final output record (stable field order). */
export function toOutput(l, s, extra) {
    return {
        motivationScore: s.motivationScore,
        motivationLevel: s.motivationLevel,
        address: l.address,
        city: l.city,
        state: l.state,
        zip: l.zip,
        listPrice: l.listPrice,
        priceBeforeLastCut: l.priceBeforeLastCut,
        priceReducedAmount: l.priceReducedAmount,
        priceCutPercent: l.priceCutPercent,
        lastPriceChangeAmount: l.lastPriceChangeAmount,
        lastPriceChangeDate: l.lastPriceChangeDate,
        isPriceReduced: l.isPriceReduced,
        daysOnMarket: l.daysOnMarket,
        listDate: l.listDate,
        matchedKeywords: s.matchedKeywords,
        motivationSignals: s.motivationSignals,
        scoreBreakdown: s.scoreBreakdown,
        beds: l.beds,
        baths: l.baths,
        bathsFull: l.bathsFull,
        bathsHalf: l.bathsHalf,
        sqft: l.sqft,
        lotSqft: l.lotSqft,
        yearBuilt: l.yearBuilt,
        pricePerSqft: l.pricePerSqft,
        estimatedValue: l.estimatedValue,
        propertyType: l.propertyType,
        status: l.status,
        isPending: l.isPending,
        isForeclosure: l.isForeclosure,
        county: l.county,
        latitude: l.latitude,
        longitude: l.longitude,
        url: l.url,
        agentName: l.agentName,
        agentPhone: l.agentPhone,
        agentEmail: l.agentEmail,
        brokerName: l.brokerName,
        officePhone: l.officePhone,
        mlsSource: l.mlsSource,
        primaryPhoto: l.primaryPhoto,
        photos: l.photos,
        description: extra.includeDescription ? l.description : null,
        tags: l.tags,
        propertyId: l.propertyId,
        listingId: l.listingId,
        source: l.source,
        searchLocation: l.searchLocation,
        changeType: extra.changeType ?? null,
        previousPrice: extra.previousPrice ?? null,
        trackedPriceHistory: extra.trackedPriceHistory ?? [],
        scrapedAt: extra.scrapedAt,
    };
}

async function run() {
    await Actor.init();
    try {
        const input = (await Actor.getInput()) ?? {};
        const { options: o, errors, warnings } = normalizeInput(input);
        warnings.forEach((w) => log.warning(w));
        if (errors.length) return await Actor.fail('Invalid input: ' + errors.join(' '));

        const locations = parseLocations(input.locations ?? []);
        const summary = { startedAt: new Date().toISOString(), locations: [], totalResults: 0, stoppedBecause: null };
        for (const l of locations.filter((x) => x.error)) {
            log.warning('Skipping location "' + l.input + '": ' + l.error);
            summary.locations.push({ input: l.input, status: 'invalid', error: l.error, results: 0 });
        }
        const valid = locations.filter((x) => !x.error);
        if (!valid.length) {
            await Actor.setValue('RUN_SUMMARY', summary);
            return await Actor.fail(
                'No valid locations. Add at least one ZIP code, "City, ST" or state – e.g. "Indianapolis, IN" or "46201".',
            );
        }

        let proxy;
        const userProxy = input.proxyConfiguration;
        if (userProxy?.useApifyProxy || userProxy?.proxyUrls?.length) {
            try {
                proxy = await Actor.createProxyConfiguration(userProxy);
            } catch (err) {
                log.warning('Could not set up proxy (' + err.message + '). Continuing without a proxy.');
            }
        }
        const http = new HttpClient({ proxyConfiguration: proxy, maxConcurrency: 2, maxRequestsPerMinute: o.maxRequestsPerMinute });
        let autoProxyTried = !!proxy;
        /** If Realtor.com blocks our IP and the user did not configure a proxy, fall back to Apify Proxy once. */
        async function tryAutoProxy() {
            if (autoProxyTried || !Actor.isAtHome()) return false;
            autoProxyTried = true;
            for (const groups of [['RESIDENTIAL'], undefined]) {
                try {
                    const p = await Actor.createProxyConfiguration(groups ? { groups, countryCode: 'US' } : {});
                    if (p) {
                        http.setProxyConfiguration(p);
                        log.warning(
                            'Realtor.com blocked the request – switched to Apify Proxy' + (groups ? ' (' + groups[0] + ')' : '') + '.',
                        );
                        return true;
                    }
                } catch (err) {
                    log.debug('Proxy group ' + (groups || ['auto']).join(',') + ' unavailable: ' + err.message);
                }
            }
            return false;
        }

        const matchers = [...KEYWORD_SIGNALS, ...customKeywordMatchers(o.keywords)];
        const monitorStore = o.onlyNewOrPriceCut ? await Actor.openKeyValueStore(MONITOR_STORE) : null;
        const stateKey = (loc) =>
            'state-' +
            createHash('sha1')
                .update((o.monitorId || 'default') + '|' + loc.query.toLowerCase())
                .digest('hex')
                .slice(0, 24);

        const seenThisRun = new Set();
        let total = 0;
        let stopAll = false;
        const now = Date.now();
        const nowIso = new Date(now).toISOString();

        for (const loc of valid) {
            if (stopAll || (o.maxTotalResults && total >= o.maxTotalResults)) {
                summary.locations.push({ input: loc.input, status: 'not-started', results: 0 });
                continue;
            }
            const entry = { input: loc.input, query: loc.query, status: 'ok', available: null, scanned: 0, results: 0, rejected: {} };
            summary.locations.push(entry);
            await Actor.setStatusMessage('Searching ' + loc.query + '…');
            const prevState = monitorStore ? ((await monitorStore.getValue(stateKey(loc))) ?? {}) : null;
            const stateUpdates = {};
            let count = 0;
            let attempt = 0;
            while (attempt < 2) {
                attempt++;
                try {
                    const iter = searchListings(
                        http,
                        {
                            location: loc.query,
                            minPrice: o.minPrice,
                            maxPrice: o.maxPrice,
                            propertyTypes: o.propertyTypes,
                            maxScan: o.maxListingsToScanPerLocation,
                        },
                        ({ total: t }) => (entry.available = t),
                    );
                    for await (const raw of iter) {
                        if (seenThisRun.has(String(raw.property_id))) continue;
                        seenThisRun.add(String(raw.property_id));
                        entry.scanned++;
                        const l = normalizeRealtor(raw, { now, maxPhotos: o.maxPhotos, searchLocation: loc.input });
                        const s = scoreListing(l, { matchers, now });
                        let diff = null;
                        if (prevState) {
                            diff = diffListing(prevState[l.propertyId], l.listPrice, nowIso);
                            stateUpdates[l.propertyId] = diff.entry;
                        }
                        const reason = rejectReason({ ...l, ...s }, o);
                        if (reason) {
                            entry.rejected[reason] = (entry.rejected[reason] || 0) + 1;
                            continue;
                        }
                        if (diff && !diff.changeType) {
                            entry.rejected.alreadySeen = (entry.rejected.alreadySeen || 0) + 1;
                            continue;
                        }
                        if (o.maxResultsPerLocation && count >= o.maxResultsPerLocation) {
                            // Over the per-location cap: don't mark as seen, so monitor mode returns it next time.
                            if (prevState) {
                                if (prevState[l.propertyId]) stateUpdates[l.propertyId] = prevState[l.propertyId];
                                else delete stateUpdates[l.propertyId];
                            }
                            entry.rejected.overLimit = (entry.rejected.overLimit || 0) + 1;
                            continue;
                        }
                        const record = toOutput(l, s, {
                            includeDescription: o.includeDescription,
                            changeType: diff?.changeType,
                            previousPrice: diff?.changeType === 'price_cut' ? diff.previousPrice : null,
                            trackedPriceHistory: diff ? historyToOutput(diff.entry[2]) : [],
                            scrapedAt: nowIso,
                        });
                        const charge = await Actor.pushData(record, CHARGE_EVENT);
                        count++;
                        total++;
                        if (charge?.eventChargeLimitReached) {
                            stopAll = true;
                            summary.stoppedBecause = 'Maximum cost per run reached';
                            break;
                        }
                        if (o.maxTotalResults && total >= o.maxTotalResults) {
                            stopAll = true;
                            summary.stoppedBecause = 'maxTotalResults reached';
                            break;
                        }
                    }
                    break;
                } catch (err) {
                    const blocked = err instanceof HttpError && (err.status === 403 || err.status === 429);
                    if (blocked && attempt < 2 && (await tryAutoProxy())) continue;
                    entry.status = 'failed';
                    entry.error =
                        err instanceof SearchError && err.code === 'LOCATION_NOT_FOUND' ? 'Location not found on Realtor.com' : err.message;
                    log.error('Failed "' + loc.input + '": ' + entry.error);
                    break;
                }
            }
            entry.results = count;
            if (monitorStore && entry.status === 'ok' && !stopAll) {
                await monitorStore.setValue(stateKey(loc), mergeState(prevState, stateUpdates));
            }
            log.info(
                loc.query +
                    ': scanned ' +
                    entry.scanned +
                    (entry.available != null ? ' of ' + entry.available : '') +
                    ' listings, saved ' +
                    count +
                    ' motivated-seller listing(s)',
            );
            await Actor.setStatusMessage('Saved ' + total + ' listings so far…');
        }

        summary.totalResults = total;
        summary.finishedAt = new Date().toISOString();
        summary.http = http.stats;
        await Actor.setValue('RUN_SUMMARY', summary);

        const ok = summary.locations.filter((l) => l.status === 'ok');
        const bad = summary.locations.filter((l) => l.status === 'failed' || l.status === 'invalid');
        if (!ok.length) return await Actor.fail('No location could be searched. See RUN_SUMMARY in the key-value store for details.');
        const msg =
            'Done: ' +
            total +
            ' motivated-seller listing(s) from ' +
            ok.length +
            ' location(s)' +
            (bad.length ? ', ' + bad.length + ' failed/invalid (see RUN_SUMMARY)' : '') +
            (total === 0
                ? o.onlyNewOrPriceCut
                    ? '. No new listings or new price cuts since the last run.'
                    : '. No listings matched – try lowering "minMotivationScore" or loosening filters.'
                : '.');
        await Actor.exit(msg);
    } catch (err) {
        log.exception(err, 'Unexpected error');
        await Actor.fail('Unexpected error: ' + err.message);
    }
}

// Only run when executed directly (lets unit tests import toOutput without starting the Actor).
if (import.meta.url === 'file://' + process.argv[1] || process.argv[1]?.endsWith('src/main.js')) await run();
