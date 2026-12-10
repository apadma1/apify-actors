/** US state codes → names. Realtor.com's geo parser needs full state names ("IN" alone is ambiguous). */
export const US_STATES = {
    AL: 'Alabama',
    AK: 'Alaska',
    AZ: 'Arizona',
    AR: 'Arkansas',
    CA: 'California',
    CO: 'Colorado',
    CT: 'Connecticut',
    DE: 'Delaware',
    DC: 'District of Columbia',
    FL: 'Florida',
    GA: 'Georgia',
    HI: 'Hawaii',
    ID: 'Idaho',
    IL: 'Illinois',
    IN: 'Indiana',
    IA: 'Iowa',
    KS: 'Kansas',
    KY: 'Kentucky',
    LA: 'Louisiana',
    ME: 'Maine',
    MD: 'Maryland',
    MA: 'Massachusetts',
    MI: 'Michigan',
    MN: 'Minnesota',
    MS: 'Mississippi',
    MO: 'Missouri',
    MT: 'Montana',
    NE: 'Nebraska',
    NV: 'Nevada',
    NH: 'New Hampshire',
    NJ: 'New Jersey',
    NM: 'New Mexico',
    NY: 'New York',
    NC: 'North Carolina',
    ND: 'North Dakota',
    OH: 'Ohio',
    OK: 'Oklahoma',
    OR: 'Oregon',
    PA: 'Pennsylvania',
    RI: 'Rhode Island',
    SC: 'South Carolina',
    SD: 'South Dakota',
    TN: 'Tennessee',
    TX: 'Texas',
    UT: 'Utah',
    VT: 'Vermont',
    VA: 'Virginia',
    WA: 'Washington',
    WV: 'West Virginia',
    WI: 'Wisconsin',
    WY: 'Wyoming',
    PR: 'Puerto Rico',
};
const STATE_NAMES = new Map(Object.entries(US_STATES).map(([code, name]) => [name.toLowerCase(), code]));

/**
 * Parse one user-supplied location into a Realtor.com search string.
 * Accepts: ZIP ("46201"), ZIP+4, "City, ST", "City, State", "County, ST" and a state code or name.
 * @returns {{ input: string, type: 'zip'|'city'|'state', query: string } | { input: string, error: string }}
 */
export function parseLocation(raw) {
    const input = String(raw ?? '').trim();
    if (!input) return { input, error: 'Empty location' };
    if (input.length > 100) return { input, error: 'Location is too long' };

    const zip = input.match(/^(\d{5})(?:-\d{4})?$/);
    if (zip) {
        if (zip[1] === '00000') return { input, error: 'Invalid ZIP code "' + input + '"' };
        return { input, type: 'zip', query: zip[1] };
    }
    if (/^\d+$/.test(input)) return { input, error: 'Invalid ZIP code "' + input + '" – US ZIP codes have 5 digits' };

    const up = input.toUpperCase();
    if (US_STATES[up]) return { input, type: 'state', query: US_STATES[up] };
    if (STATE_NAMES.has(input.toLowerCase())) return { input, type: 'state', query: US_STATES[STATE_NAMES.get(input.toLowerCase())] };

    const m = input.match(/^([A-Za-z][A-Za-z .'-]{1,60}),\s*([A-Za-z .]{2,30})$/);
    if (m) {
        const place = m[1].trim().replace(/\s+/g, ' ');
        const st = m[2].trim();
        const code = US_STATES[st.toUpperCase()] ? st.toUpperCase() : STATE_NAMES.get(st.toLowerCase());
        if (!code) return { input, error: 'Unknown US state "' + st + '" in "' + input + '"' };
        return { input, type: 'city', query: place + ', ' + code };
    }
    return { input, error: 'Unrecognized location "' + input + '". Use a ZIP code, "City, ST" or a state, e.g. "Indianapolis, IN".' };
}

/** Normalize the "locations" input (array or comma/newline-separated string), dropping duplicates. */
export function parseLocations(value) {
    const list = Array.isArray(value) ? value : String(value ?? '').split(/\n|;/);
    const seen = new Set();
    const out = [];
    for (const item of list) {
        const raw = typeof item === 'string' ? item : item?.url;
        if (raw == null || !String(raw).trim()) continue;
        const parsed = parseLocation(raw);
        const key = parsed.error ? 'err:' + parsed.input : parsed.query.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(parsed);
    }
    return out;
}
