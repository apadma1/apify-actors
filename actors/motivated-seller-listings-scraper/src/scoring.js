/**
 * Motivation scoring – transparent, rule-based and deterministic.
 *
 *   keywords      up to 45 pts  (distress / urgency phrases in the listing remarks)
 *   price cut     up to 25 pts  (size of the reduction from the original list price + recency)
 *   days on mkt   up to 20 pts  (stale listings)
 *   flags         up to 10 pts  (foreclosure flag, "investment opportunity" tag)
 *
 * Every point awarded is recorded in "signals" so users can see exactly why a listing scored what it did.
 */

/** Combine several regexes into one matcher with a RegExp-like test(). */
export const anyOf = (...res) => ({ test: (t) => res.some((r) => r.test(t)) });

/** Built-in motivated-seller phrases. "label" is what appears in matchedKeywords. */
export const KEYWORD_SIGNALS = [
    {
        label: 'as-is',
        points: 15,
        re: /\bas-is\b|\b(?:sold|selling|being sold|offered|conveys?|purchased|bought|in|is)\s+["“']?as\s+is\b|\bas\s+is,?\s+where\s+is\b/i,
    },
    { label: 'fixer upper', points: 15, re: /\bfixer(?:[\s-]?upper)?s?\b/i },
    { label: 'investor special', points: 15, re: /\binvestors?\s+special\b/i },
    { label: 'handyman special', points: 12, re: /\bhandy\s?man(?:'s)?(?:\s+special)?\b/i },
    {
        label: 'cash only',
        points: 15,
        re: /\bcash\s+(?:only|buyers?\s+only|offers?\s+only)\b|\bonly\s+cash\b|\bcash\s+or\s+(?:hard\s+money|conventional\s+only)\b/i,
    },
    {
        label: 'motivated seller',
        points: 15,
        re: /\bmotivated\s+(?:sellers?|owners?)\b|\bseller\s+is\s+motivated\b|\bhighly\s+motivated\b/i,
    },
    { label: 'must sell', points: 12, re: /\bmust\s+(?:sell|go|be\s+sold)\b|\bneeds?\s+to\s+sell\b/i },
    { label: 'estate sale', points: 10, re: /\bestate\s+(?:sale|property|settlement)\b|\bheirs?\b|\bestate\s+of\b/i },
    { label: 'probate', points: 12, re: /\bprobate\b|\bpersonal\s+representative\b|\bcourt\s+approv(?:al|ed)\b/i },
    {
        label: 'foreclosure / REO',
        points: 12,
        // "REO" stays case-sensitive (avoids "Oreo"); the rest is case-insensitive.
        re: anyOf(/\bforeclos(?:ure|ed)\b|\bbank[\s-]owned\b|\bshort\s+sale\b|\bHUD\s+home\b|\bsheriff'?s?\s+sale\b/i, /\bREO\b/),
    },
    {
        label: 'needs work',
        points: 10,
        re: /\bneeds?\s+(?:some\s+|a\s+lot\s+of\s+|major\s+|extensive\s+)?(?:work|tlc|repairs?|updating|rehab|renovation|love)\b|\bTLC\b/i,
    },
    {
        label: 'major repairs',
        points: 10,
        re: /\b(?:fire|water|smoke|storm|flood)\s+damage(?:d)?\b|\bfoundation\s+(?:issues?|problems?|repairs?)\b|\bneeds?\s+(?:a\s+)?new\s+roof\b|\bmajor\s+repairs?\b|\bstructural\s+(?:issues?|damage)\b|\bgut\s+(?:job|rehab)\b|\bteardown\b|\btear\s+down\b/i,
    },
    {
        label: 'no repairs by seller',
        points: 10,
        re: /\bno\s+repairs\b|\bseller\s+(?:will\s+not|won'?t)\s+(?:make|do)\s+(?:any\s+)?repairs\b|\bwill\s+not\s+(?:make|do)\s+(?:any\s+)?repairs\b/i,
    },
    {
        label: 'sweat equity',
        points: 10,
        re: /\bsweat\s+equity\b|\bbring\s+your\s+(?:tools|hammer|vision|contractor|imagination)\b|\bdiamond\s+in\s+the\s+rough\b/i,
    },
    {
        label: 'bring all offers',
        points: 10,
        re: /\bbring\s+(?:all|any|your)\s+offers\b|\ball\s+offers\s+(?:will\s+be\s+)?considered\b|\bmake\s+(?:an|your|us\s+an)\s+offer\b|\bopen\s+to\s+(?:all\s+)?offers\b|\bOBO\b/i,
    },
    {
        label: 'priced to sell',
        points: 8,
        re: /\bpriced?\s+to\s+sell\b|\bpriced\s+(?:well\s+)?below\b|\bbelow\s+(?:market|appraisal|assessed)\b|\bunder\s+market\s+value\b|\bpriced\s+for\s+(?:a\s+)?quick\s+sale\b|\bquick\s+sale\b/i,
    },
    {
        label: 'investor opportunity',
        points: 8,
        re: /\binvestors?\s+(?:welcome|opportunity|alert|dream|take\s+note)\b|\bgreat\s+(?:for|opportunity\s+for)\s+(?:an?\s+)?investors?\b|\binvestment\s+opportunity\b|\bflip(?:pers?|\s+opportunity)?\b|\brehab\b|\bBRRRR?\b/i,
    },
    { label: 'vacant', points: 5, re: /\bvacant\b|\bunoccupied\b/i },
    { label: 'tenant occupied', points: 5, re: /\btenant[\s-]occupied\b|\btenants?\s+in\s+place\b|\bcurrently\s+rented\b/i },
    { label: 'relocation', points: 5, re: /\brelocat(?:ing|ion|ed)\b|\bjob\s+transfer\b/i },
    { label: 'divorce', points: 8, re: /\bdivorce\b/i },
];

export const CAPS = { keywords: 45, priceCut: 25, daysOnMarket: 20, flags: 10 };

const escapeRe = (s) => s.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');

/** Build matchers for user-supplied extra keywords (plain text, case-insensitive, word-boundary). */
export function customKeywordMatchers(keywords = [], points = 10) {
    return keywords
        .map((k) => String(k).trim())
        .filter(Boolean)
        .map((k) => ({
            label: k.toLowerCase(),
            points,
            custom: true,
            re: new RegExp('(?:^|[^\\p{L}\\p{N}])' + escapeRe(k).replace(/[\s-]+/g, '[\\s-]+') + '(?=$|[^\\p{L}\\p{N}])', 'iu'),
        }));
}

/** Return every signal whose pattern appears in text (built-in + custom, deduped by label). */
export function matchKeywords(text, matchers = KEYWORD_SIGNALS) {
    if (!text) return [];
    const out = [];
    const seen = new Set();
    for (const m of matchers) {
        if (seen.has(m.label)) continue;
        if (m.re.test(text)) {
            seen.add(m.label);
            out.push(m);
        }
    }
    return out;
}

export function priceCutPoints(pct, lastChangeDays) {
    if (!(pct > 0)) return 0;
    let pts = pct >= 20 ? 22 : pct >= 15 ? 19 : pct >= 10 ? 15 : pct >= 5 ? 10 : pct >= 2 ? 6 : 3;
    if (lastChangeDays != null && lastChangeDays <= 14) pts += 3;
    return Math.min(CAPS.priceCut, pts);
}

export function daysOnMarketPoints(dom) {
    if (dom == null || !(dom >= 0)) return 0;
    if (dom >= 180) return 20;
    if (dom >= 120) return 16;
    if (dom >= 90) return 12;
    if (dom >= 60) return 8;
    if (dom >= 30) return 4;
    return 0;
}

export function levelFor(score) {
    if (score >= 60) return 'hot';
    if (score >= 35) return 'warm';
    if (score > 0) return 'mild';
    return 'none';
}

/**
 * Score a normalized listing.
 * @param {{ description?: string|null, priceCutPercent?: number|null, priceReducedAmount?: number|null,
 *           lastPriceChangeDate?: string|null, daysOnMarket?: number|null, isForeclosure?: boolean, tags?: string[] }} l
 * @param {{ matchers?: object[], now?: number }} [opts]
 */
export function scoreListing(l, { matchers = KEYWORD_SIGNALS, now = Date.now() } = {}) {
    const signals = [];
    const matched = matchKeywords(l.description || '', matchers);
    let kw = 0;
    for (const m of matched) {
        kw += m.points;
        signals.push('Keyword "' + m.label + '" (+' + m.points + ')');
    }
    kw = Math.min(CAPS.keywords, kw);

    const lastChangeDays = l.lastPriceChangeDate ? Math.floor((now - Date.parse(l.lastPriceChangeDate)) / 86_400_000) : null;
    const pc = priceCutPoints(l.priceCutPercent, lastChangeDays);
    if (pc) {
        signals.push(
            'Price cut ' +
                l.priceCutPercent.toFixed(1) +
                '%' +
                (l.priceReducedAmount ? ' ($' + Math.round(l.priceReducedAmount).toLocaleString('en-US') + ')' : '') +
                (lastChangeDays != null && lastChangeDays <= 14 ? ', last change ' + lastChangeDays + 'd ago' : '') +
                ' (+' +
                pc +
                ')',
        );
    }

    const dp = daysOnMarketPoints(l.daysOnMarket);
    if (dp) signals.push(l.daysOnMarket + ' days on market (+' + dp + ')');

    let fl = 0;
    if (l.isForeclosure) {
        fl += 10;
        signals.push('Foreclosure flag (+10)');
    }
    if ((l.tags || []).includes('investment_opportunity')) {
        fl += 5;
        signals.push('Tagged "investment opportunity" (+5)');
    }
    fl = Math.min(CAPS.flags, fl);

    const breakdown = { keywords: kw, priceCut: pc, daysOnMarket: dp, flags: fl };
    const score = Math.min(100, kw + pc + dp + fl);
    return {
        motivationScore: score,
        motivationLevel: levelFor(score),
        matchedKeywords: matched.map((m) => m.label),
        motivationSignals: signals,
        scoreBreakdown: breakdown,
    };
}
