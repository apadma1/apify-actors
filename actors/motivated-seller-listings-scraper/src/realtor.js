import { HttpError } from './http.js';

/** Realtor.com public search (the same GraphQL endpoint the website's search page calls). No login, no cookies. */
export const ENDPOINT = 'https://www.realtor.com/frontdoor/graphql';
export const PAGE_SIZE = 200;
/** Realtor.com stops returning results past ~10k offset; we never go beyond this. */
export const MAX_OFFSET = 9800;

export const PROPERTY_TYPES = ['single_family', 'multi_family', 'condos', 'townhomes', 'mobile', 'farm', 'land'];

const HEADERS = {
    'rdc-client-name': 'RDC_WEB_SRP_FS_PAGE',
    'rdc-client-version': '3.0.2515',
    origin: 'https://www.realtor.com',
    referer: 'https://www.realtor.com/realestateandhomes-search/',
};

const RESULT_FIELDS =
    'property_id listing_id list_price list_date last_update_date href permalink status price_reduced_amount ' +
    'last_price_change_amount last_price_change_date tags ' +
    'description { type sqft beds baths baths_full baths_half lot_sqft year_built text } ' +
    'location { address { line city state_code postal_code coordinate { lat lon } } county { name } } ' +
    'flags { is_price_reduced is_foreclosure is_new_listing is_pending is_contingent } ' +
    'estimate { estimate } primary_photo { href } photos { href } ' +
    'advertisers { type name email phones { number type primary } broker { name } office { name phones { number } } } ' +
    'source { id }';

export class SearchError extends Error {
    constructor(message, { code, retryable = false } = {}) {
        super(message);
        this.name = 'SearchError';
        this.code = code;
        this.retryable = retryable;
    }
}

const gqlString = (s) => JSON.stringify(String(s));

/** Build the GraphQL search criteria. Exported for unit tests. */
export function buildSearchQuery({ location, minPrice, maxPrice, propertyTypes = [], offset = 0, limit = PAGE_SIZE }) {
    const crit = ['status:[for_sale]', 'search_location:{location:' + gqlString(location) + '}'];
    const price = [];
    if (minPrice > 0) price.push('min:' + Math.floor(minPrice));
    if (maxPrice > 0) price.push('max:' + Math.floor(maxPrice));
    if (price.length) crit.push('list_price:{' + price.join(',') + '}');
    const types = propertyTypes.filter((t) => PROPERTY_TYPES.includes(t));
    if (types.length) crit.push('type:[' + types.map(gqlString).join(',') + ']');
    // An explicit, nearly-unique sort is required for stable pagination. Realtor.com's default "relevance" order
    // reshuffles between pages (~79% unique IDs over 5 pages), and list_date alone is null for many listings in some
    // markets (Cleveland: 72% unique). Cheapest-first with list_date as tie-breaker gave 99%+ unique in every market tested.
    const sort = ', sort:[{field:list_price,direction:asc},{field:list_date,direction:desc}]';
    return (
        'query ConsumerSearchQuery { home_search(query:{' +
        crit.join(', ') +
        '}' +
        sort +
        ', limit:' +
        limit +
        ', offset:' +
        offset +
        '){ total count results { ' +
        RESULT_FIELDS +
        ' } } }'
    );
}

/** Validate a GraphQL response and return { total, results }. Exported for unit tests. */
export function parseSearchResponse(body) {
    if (!body || typeof body !== 'object') throw new SearchError('Empty response from Realtor.com', { retryable: true });
    const errors = Array.isArray(body.errors) ? body.errors : [];
    const hs = body.data?.home_search;
    if (errors.length && !hs) {
        const e = errors[0];
        const code = e.extensions?.code || e.extensions?.data?.eCode;
        if (code === 'BAD_SEARCH_ERROR' || /Location not found/i.test(e.message || '')) {
            throw new SearchError('Location not found on Realtor.com', { code: 'LOCATION_NOT_FOUND' });
        }
        if (code === 'GRAPHQL_VALIDATION_FAILED') throw new SearchError('Realtor.com rejected the query: ' + e.message, { code });
        throw new SearchError('Realtor.com error: ' + (e.message || 'unknown'), { code, retryable: true });
    }
    if (!hs) throw new SearchError('Unexpected response shape from Realtor.com', { retryable: true });
    return { total: Number(hs.total) || 0, results: Array.isArray(hs.results) ? hs.results.filter((r) => r?.property_id) : [] };
}

/**
 * Page through all for-sale listings in a location.
 * @param {import('./http.js').HttpClient} http
 * @param {object} params buildSearchQuery params + maxScan
 * @param {(info: { total: number, offset: number }) => void} [onPage]
 */
export async function* searchListings(http, params, onPage) {
    const maxScan = params.maxScan > 0 ? params.maxScan : Infinity;
    let offset = 0;
    let total = Infinity;
    let pageRetries = 0;
    while (offset < Math.min(total, maxScan) && offset <= MAX_OFFSET) {
        const limit = Math.min(PAGE_SIZE, maxScan - offset);
        const query = buildSearchQuery({ ...params, offset, limit });
        let parsed;
        try {
            const body = await http.request(ENDPOINT, {
                method: 'POST',
                json: { operationName: 'ConsumerSearchQuery', query, variables: {} },
                headers: HEADERS,
            });
            parsed = parseSearchResponse(body);
        } catch (e) {
            let err = e;
            // GraphQL validation / geo errors come back as HTTP 400 with a JSON body.
            if (err instanceof HttpError && err.status === 400 && err.body) {
                try {
                    parseSearchResponse(JSON.parse(err.body));
                } catch (inner) {
                    if (inner instanceof SearchError) err = inner;
                }
            }
            if (err instanceof SearchError && err.retryable && pageRetries < 2) {
                pageRetries++;
                continue;
            }
            throw err;
        }
        pageRetries = 0;
        total = parsed.total;
        onPage?.({ total, offset });
        if (!parsed.results.length) break;
        for (const r of parsed.results) yield r;
        offset += parsed.results.length;
    }
}
