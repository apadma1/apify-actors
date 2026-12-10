import { PROPERTY_TYPES } from './realtor.js';

const toList = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((s) => String(s).trim()).filter(Boolean);

const nonNeg = (v, def = 0) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : def;
};

/**
 * Validate and normalize raw Actor input. Returns { options, errors, warnings }.
 * Pure function – no I/O – so it is fully unit-tested.
 */
export function normalizeInput(input = {}) {
    const errors = [];
    const warnings = [];
    const o = {
        keywords: toList(input.keywords),
        requireKeywordMatch: !!input.requireKeywordMatch,
        excludeKeywords: toList(input.excludeKeywords).map((s) => s.toLowerCase()),
        minMotivationScore: Math.min(100, nonNeg(input.minMotivationScore, 25)),
        minDaysOnMarket: nonNeg(input.minDaysOnMarket),
        minPriceCutPercent: nonNeg(input.minPriceCutPercent),
        minPriceCutAmount: nonNeg(input.minPriceCutAmount),
        onlyPriceReduced: !!input.onlyPriceReduced,
        minPrice: nonNeg(input.minPrice),
        maxPrice: nonNeg(input.maxPrice),
        minBeds: nonNeg(input.minBeds),
        propertyTypes: toList(input.propertyTypes).map((s) => s.toLowerCase()),
        includePending: !!input.includePending,
        maxResultsPerLocation: nonNeg(input.maxResultsPerLocation, 500),
        maxTotalResults: nonNeg(input.maxTotalResults),
        maxListingsToScanPerLocation: Math.min(10000, nonNeg(input.maxListingsToScanPerLocation, 10000)),
        maxPhotos: Math.min(50, nonNeg(input.maxPhotos, 10)),
        includeDescription: input.includeDescription !== false,
        onlyNewOrPriceCut: !!input.onlyNewOrPriceCut,
        monitorId: String(input.monitorId ?? '').trim(),
        maxRequestsPerMinute: Math.max(1, nonNeg(input.maxRequestsPerMinute, 60)),
    };
    if (o.maxPrice && o.minPrice && o.maxPrice < o.minPrice) errors.push('"maxPrice" must be greater than "minPrice".');
    const badTypes = o.propertyTypes.filter((t) => !PROPERTY_TYPES.includes(t));
    if (badTypes.length) {
        warnings.push('Ignoring unknown property type(s): ' + badTypes.join(', ') + '. Allowed: ' + PROPERTY_TYPES.join(', '));
        o.propertyTypes = o.propertyTypes.filter((t) => PROPERTY_TYPES.includes(t));
    }
    return { options: o, errors, warnings };
}

/**
 * Decide whether a normalized + scored listing should be returned.
 * @returns {string|null} null when accepted, otherwise the reason it was rejected (for stats)
 */
export function rejectReason(l, o) {
    if (!o.includePending && l.isPending) return 'pending';
    if (o.minPrice && l.listPrice != null && l.listPrice < o.minPrice) return 'price';
    if (o.maxPrice && l.listPrice != null && l.listPrice > o.maxPrice) return 'price';
    if (o.minBeds && (l.beds ?? 0) < o.minBeds) return 'beds';
    if (o.excludeKeywords.length) {
        const text = (l.description || '').toLowerCase();
        if (o.excludeKeywords.some((k) => text.includes(k))) return 'excludeKeyword';
    }
    if (o.minDaysOnMarket && (l.daysOnMarket ?? -1) < o.minDaysOnMarket) return 'daysOnMarket';
    if (o.onlyPriceReduced && !l.isPriceReduced) return 'notReduced';
    if (o.minPriceCutPercent && (l.priceCutPercent ?? 0) < o.minPriceCutPercent) return 'priceCut';
    if (o.minPriceCutAmount && (l.priceReducedAmount ?? 0) < o.minPriceCutAmount) return 'priceCut';
    if (o.requireKeywordMatch && !l.matchedKeywords.length) return 'keyword';
    if ((l.motivationScore ?? 0) < o.minMotivationScore) return 'score';
    return null;
}
