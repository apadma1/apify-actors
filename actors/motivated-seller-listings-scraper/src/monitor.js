/**
 * Monitor mode: remember every listing we have seen (propertyId → last price) and only emit
 * listings that are new, or whose price dropped since the previous run.
 */
export const MAX_TRACKED = 100_000;

/** Snapshot entry stored per property: [price, firstSeenIso, priceHistory[]]. */
export function diffListing(prev, listPrice, nowIso) {
    if (!prev)
        return { changeType: 'new', previousPrice: null, entry: [listPrice, nowIso, listPrice != null ? [[nowIso, listPrice]] : []] };
    const [oldPrice, firstSeen, history = []] = prev;
    if (listPrice != null && oldPrice != null && listPrice < oldPrice) {
        const h = [...history, [nowIso, listPrice]].slice(-20);
        return { changeType: 'price_cut', previousPrice: oldPrice, entry: [listPrice, firstSeen, h] };
    }
    const h = listPrice != null && listPrice !== oldPrice ? [...history, [nowIso, listPrice]].slice(-20) : history;
    return { changeType: null, previousPrice: oldPrice, entry: [listPrice ?? oldPrice, firstSeen, h] };
}

/** Merge new state into old, keeping at most "max" entries (entries updated this run win). */
export function mergeState(oldState = {}, updates = {}, max = MAX_TRACKED) {
    const out = {};
    let n = 0;
    for (const k of Object.keys(updates)) {
        if (n >= max) break;
        out[k] = updates[k];
        n++;
    }
    for (const k of Object.keys(oldState)) {
        if (n >= max) break;
        if (k in out) continue;
        out[k] = oldState[k];
        n++;
    }
    return out;
}

/** Convert stored history into output form. */
export const historyToOutput = (history = []) => history.map(([date, price]) => ({ date, price }));
