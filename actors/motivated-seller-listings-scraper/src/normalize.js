const DAY = 86_400_000;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Realtor.com photo URL → https + 1024x768 variant (the API returns tiny thumbnails ending in "s.jpg"). */
export function photoUrl(href) {
    if (!href || typeof href !== 'string') return null;
    let u = href.replace(/^http:\/\//, 'https://');
    if (/rdcpix\.com\/.+s\.(jpg|webp)$/i.test(u)) u = u.replace(/s\.(jpg|webp)$/i, 'od-w1024_h768.jpg');
    return u;
}

export function formatPhone(n) {
    const d = String(n ?? '').replace(/\D/g, '');
    if (d.length === 10) return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 11 && d[0] === '1') return formatPhone(d.slice(1));
    return d || null;
}

export function daysBetween(fromIso, now = Date.now()) {
    const t = Date.parse(fromIso);
    if (!Number.isFinite(t)) return null;
    return Math.max(0, Math.floor((now - t) / DAY));
}

/**
 * Turn one Realtor.com home_search result into the Actor's flat output record (without score fields).
 * @param {object} r raw result
 * @param {{ now?: number, maxPhotos?: number, includeDescription?: boolean, searchLocation?: string }} [opts]
 */
export function normalizeRealtor(r, { now = Date.now(), maxPhotos = 10, searchLocation = null } = {}) {
    const d = r.description || {};
    const addr = r.location?.address || {};
    const listPrice = num(r.list_price);
    const reduced = num(r.price_reduced_amount) && r.price_reduced_amount > 0 ? r.price_reduced_amount : null;
    const lastChange = num(r.last_price_change_amount);
    // Realtor.com's price_reduced_amount is the size of the MOST RECENT cut (it always equals -last_price_change_amount).
    const priceBeforeLastCut = listPrice != null && reduced ? listPrice + reduced : null;
    const priceCutPercent = reduced && priceBeforeLastCut ? Math.round((reduced / priceBeforeLastCut) * 1000) / 10 : null;
    // list_date resets when a home is relisted; if a price change predates it, the listing is at least that old.
    const lastChangeDate = str(r.last_price_change_date);
    const listT = Date.parse(r.list_date);
    const changeT = Date.parse(lastChangeDate);
    const onMarketSince = Number.isFinite(changeT) && (!Number.isFinite(listT) || changeT < listT) ? lastChangeDate : str(r.list_date);

    const advertisers = Array.isArray(r.advertisers) ? r.advertisers : [];
    const agent = advertisers.find((a) => a?.type === 'seller') || advertisers[0] || null;
    const phones = Array.isArray(agent?.phones) ? agent.phones : [];
    const agentPhone = (phones.find((p) => p?.primary) || phones[0])?.number;
    const officePhone = agent?.office?.phones?.[0]?.number;

    const photos = [];
    for (const p of Array.isArray(r.photos) ? r.photos : []) {
        const u = photoUrl(p?.href);
        if (u && !photos.includes(u)) photos.push(u);
        if (photos.length >= maxPhotos) break;
    }
    const primaryPhoto = photoUrl(r.primary_photo?.href) || photos[0] || null;
    const sqft = num(d.sqft);
    const flags = r.flags || {};

    return {
        propertyId: String(r.property_id),
        listingId: r.listing_id != null ? String(r.listing_id) : null,
        source: 'realtor.com',
        url: str(r.href) || (r.permalink ? 'https://www.realtor.com/realestateandhomes-detail/' + r.permalink : null),
        status: str(r.status),
        address: str(addr.line),
        city: str(addr.city),
        state: str(addr.state_code),
        zip: str(addr.postal_code),
        county: str(r.location?.county?.name),
        latitude: num(addr.coordinate?.lat),
        longitude: num(addr.coordinate?.lon),
        propertyType: str(d.type),
        listPrice,
        priceBeforeLastCut,
        priceReducedAmount: reduced,
        priceCutPercent,
        lastPriceChangeAmount: lastChange,
        lastPriceChangeDate: lastChangeDate,
        isPriceReduced: !!(flags.is_price_reduced || reduced),
        listDate: str(r.list_date),
        daysOnMarket: onMarketSince ? daysBetween(onMarketSince, now) : null,
        beds: num(d.beds),
        baths: num(d.baths),
        bathsFull: num(d.baths_full),
        bathsHalf: num(d.baths_half),
        sqft,
        lotSqft: num(d.lot_sqft),
        yearBuilt: num(d.year_built),
        pricePerSqft: listPrice && sqft ? Math.round(listPrice / sqft) : null,
        estimatedValue: num(r.estimate?.estimate),
        isForeclosure: !!flags.is_foreclosure,
        isPending: !!(flags.is_pending || flags.is_contingent),
        isNewListing: !!flags.is_new_listing,
        tags: Array.isArray(r.tags) ? r.tags : [],
        agentName: str(agent?.name),
        agentEmail: str(agent?.email),
        agentPhone: agentPhone ? formatPhone(agentPhone) : null,
        brokerName: str(agent?.office?.name) || str(agent?.broker?.name),
        officePhone: officePhone ? formatPhone(officePhone) : null,
        mlsSource: str(r.source?.id),
        primaryPhoto,
        photos,
        description: str(d.text),
        searchLocation,
        lastUpdated: str(r.last_update_date),
    };
}
