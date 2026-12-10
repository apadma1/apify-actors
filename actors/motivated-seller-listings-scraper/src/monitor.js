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

/**
 * What to do with one scanned listing in monitor mode.
 * Filtered-out listings and listings past the cap are not remembered (`keep`), unless a previous
 * run already returned them — then the old snapshot stays, so a later price drop is still visible.
 * A listing already returned whose price did not drop is remembered at the new price (`update`) and not emitted.
 * Listings we are about to save are `update` after the save succeeds.
 */
export function monitorDecision({ diff, reject, overCap }) {
    if (reject) return { emit: false, mode: 'keep' };
    if (diff && !diff.changeType) return { emit: false, mode: 'update' };
    if (overCap) return { emit: false, mode: 'keep' };
    return { emit: true, mode: 'update' };
}

/**
 * Apply a monitor decision to the state map for this run.
 * `keep` drops a listing the user has not been shown, and leaves a previously returned listing unchanged.
 * `update` stores this run's price snapshot.
 */
export function trackMonitorListing(stateUpdates, prevState, propertyId, nextEntry, mode) {
    if (!prevState || propertyId == null) return;
    if (mode === 'update') {
        stateUpdates[propertyId] = nextEntry;
        return;
    }
    if (prevState[propertyId]) stateUpdates[propertyId] = prevState[propertyId];
    else delete stateUpdates[propertyId];
}

/**
 * Write the monitor snapshot after a location was actually searched.
 * A cap or a spend limit sets stopAll but must still persist listings already returned.
 * A location that never started (`not-started`) has nothing new to save.
 */
export function shouldPersistMonitorState(status) {
    return status === 'ok' || status === 'failed';
}
