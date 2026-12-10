# Test report: motivated-seller-listings-scraper

**Rule for this Actor:** test the backend and front end and log the results **before** anything is uploaded to Apify. Everything in sections 1–4 was run and passed before the first commit and before `apify push`. Section 5 (Apify platform) was appended after the upload.

## Environment

| Item                | Value                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Date                | 2026-12-10 (America/Indianapolis, UTC−5)                                                     |
| Machine             | Linux x64 dev box, residential-class network, **no proxy**                                   |
| Node.js             | v24.22.3 (local) and v22.24.0 (unit tests re-run on Node 22, which CI uses)                  |
| Apify SDK / Crawlee | apify 4.0.0 / crawlee 4.0.0, undici 8.x                                                      |
| Apify CLI           | 1.14.0 (local), apify-cli@1 via npx (CI)                                                     |
| Source              | Realtor.com public search GraphQL (`/frontdoor/graphql`, `home_search`), no login or cookies |

## Summary

| Suite                                                                 | Pass | Fail |
| --------------------------------------------------------------------- | ---- | ---- |
| Unit tests (backend + front-end schema tests), Node 24                | 52   | 0    |
| Unit tests, Node 22                                                   | 52   | 0    |
| Live integration tests (4 markets + 3 edge cases + results writer)    | 8    | 0    |
| Local `apify run` scenarios                                           | 9    | 0    |
| Front-end validation (schemas, README lint, formatting, lint, syntax) | 6    | 0    |

The first live run **failed** one test: Cleveland, OH scanned only 1,525 of 2,131 listings (606 duplicates across pages). Root cause: many Cleveland listings have no list date, so sorting by `list_date` alone paginated unstably. Fix: sort by `list_price asc`, then `list_date desc`. The re-run below covers 98.3–99.3% of every market. This is logged because it's exactly the kind of bug these tests exist to catch.

## 1. Backend: unit tests (`npm test`)

| File                        | Test                                                                                              | Result  |
| --------------------------- | ------------------------------------------------------------------------------------------------- | ------- |
| filters.test.js             | normalizeInput: defaults                                                                          | ✅ pass |
| filters.test.js             | normalizeInput: validation and coercion                                                           | ✅ pass |
| filters.test.js             | rejectReason: each filter                                                                         | ✅ pass |
| filters.test.js             | rejectReason: keyword requirement (any built-in or custom keyword)                                | ✅ pass |
| http.test.js                | retries 503 and network errors, then succeeds                                                     | ✅ pass |
| http.test.js                | honours Retry-After on 429 (rate limited)                                                         | ✅ pass |
| http.test.js                | 403 without a proxy fails fast (no pointless retries on the same IP)                              | ✅ pass |
| http.test.js                | 403 with a proxy is retried on a new IP                                                           | ✅ pass |
| http.test.js                | gives up after maxRetries and rethrows the last error                                             | ✅ pass |
| http.test.js                | 200 with a non-JSON body (maintenance page) is retried                                            | ✅ pass |
| http.test.js                | 400 is not retried and keeps the response body for diagnostics                                    | ✅ pass |
| http.test.js                | isRetryable / backoffMs helpers                                                                   | ✅ pass |
| http.test.js                | mapLimit preserves order and caps concurrency                                                     | ✅ pass |
| locations.test.js           | ZIP codes                                                                                         | ✅ pass |
| locations.test.js           | City, ST and City, State                                                                          | ✅ pass |
| locations.test.js           | states map to full names (Realtor.com treats "IN" as ambiguous)                                   | ✅ pass |
| locations.test.js           | invalid locations are reported, not thrown                                                        | ✅ pass |
| locations.test.js           | parseLocations accepts arrays and strings, drops blanks and duplicates                            | ✅ pass |
| monitor.test.js             | first sighting is "new" and starts a price history                                                | ✅ pass |
| monitor.test.js             | lower price is a "price_cut" with previousPrice and appended history                              | ✅ pass |
| monitor.test.js             | unchanged or higher price is not emitted, but a raise is recorded                                 | ✅ pass |
| monitor.test.js             | history is capped at 20 points                                                                    | ✅ pass |
| monitor.test.js             | mergeState: updates win and the size cap is enforced                                              | ✅ pass |
| normalize.test.js           | photoUrl upgrades thumbnails to https 1024x768                                                    | ✅ pass |
| normalize.test.js           | formatPhone and daysBetween                                                                       | ✅ pass |
| normalize.test.js           | normalizes a real price-reduced listing (fixture captured from Realtor.com)                       | ✅ pass |
| normalize.test.js           | relisted homes: DOM counts from the earlier price change, not the reset list date                 | ✅ pass |
| normalize.test.js           | listing without a price cut                                                                       | ✅ pass |
| normalize.test.js           | pending flag                                                                                      | ✅ pass |
| normalize.test.js           | sparse / malformed records never throw and yield nulls                                            | ✅ pass |
| realtor.test.js             | buildSearchQuery: status enum, escaped location, price, types, stable sort                        | ✅ pass |
| realtor.test.js             | parseSearchResponse: ok, location not found, validation error, bad shape                          | ✅ pass |
| realtor.test.js             | searchListings pages until total is reached                                                       | ✅ pass |
| realtor.test.js             | searchListings respects maxScan and stops on an empty page                                        | ✅ pass |
| realtor.test.js             | searchListings converts an HTTP 400 GraphQL geo error into LOCATION_NOT_FOUND                     | ✅ pass |
| realtor.test.js             | searchListings retries a transient GraphQL error twice, then gives up                             | ✅ pass |
| realtor.test.js             | searchListings surfaces a 403 block to the caller (so main.js can switch to a proxy)              | ✅ pass |
| schemas.test.js (front end) | actor.json points at files that exist and matches package.json                                    | ✅ pass |
| schemas.test.js (front end) | input schema: every field is well-formed for the Apify form                                       | ✅ pass |
| schemas.test.js (front end) | input schema defaults and prefill produce a valid run configuration                               | ✅ pass |
| schemas.test.js (front end) | every input field is read by the code and documented in the README                                | ✅ pass |
| schemas.test.js (front end) | dataset views only reference fields that exist in the schema                                      | ✅ pass |
| schemas.test.js (front end) | toOutput emits exactly the fields declared in dataset_schema.json                                 | ✅ pass |
| schemas.test.js (front end) | every field used in the Store views exists in the REAL sample output (samples/sample-output.json) | ✅ pass |
| schemas.test.js (front end) | output schema links to the dataset view and RUN_SUMMARY                                           | ✅ pass |
| scoring.test.js             | built-in keywords match common listing phrasing                                                   | ✅ pass |
| scoring.test.js             | built-in keywords avoid obvious false positives                                                   | ✅ pass |
| scoring.test.js             | every built-in signal has a label, points and a regex                                             | ✅ pass |
| scoring.test.js             | custom keywords: case-insensitive, whole word, hyphen/space tolerant, regex-safe                  | ✅ pass |
| scoring.test.js             | price cut and DOM point ladders                                                                   | ✅ pass |
| scoring.test.js             | scoreListing: explainable – breakdown sums to the score and signals list every point              | ✅ pass |
| scoring.test.js             | scoreListing: caps keep the score within 0-100                                                    | ✅ pass |

Fixture: `test/fixtures/realtor-search-page.json` is 3 real Realtor.com search results captured on 2026-12-10 (one with a price cut, one plain, one pending), with agent contact details anonymised.

## 2. Backend: live integration tests (`LIVE=1 npm run test:live`)

Each market was a **full scan** (every for-sale listing, 200 per request, 40 req/min), normalized and scored with the default filters.

| Market           | Available | Scanned      | Dupes across pages | Matched (score ≥ 25) | Hot | Warm | With keyword | Price-reduced | DOM ≥ 90 | Requests | Retries / blocked | Time   |
| ---------------- | --------- | ------------ | ------------------ | -------------------- | --- | ---- | ------------ | ------------- | -------- | -------- | ----------------- | ------ |
| Indianapolis, IN | 4838      | 4801 (99.2%) | 37                 | 850                  | 16  | 287  | 784          | 2747          | 2020     | 25       | 0 / 0             | 37.5 s |
| Dallas, TX       | 5515      | 5423 (98.3%) | 92                 | 1020                 | 26  | 276  | 1022         | 2576          | 2211     | 28       | 0 / 0             | 43.2 s |
| Cleveland, OH    | 2131      | 2116 (99.3%) | 15                 | 279                  | 8   | 120  | 944          | 875           | 110      | 11       | 0 / 0             | 16.5 s |
| 46201            | 363       | 357 (98.3%)  | 6                  | 99                   | 0   | 37   | 94           | 209           | 176      | 2        | 0 / 0             | 2.9 s  |

Field fill rates (% of scanned listings with a value):

| Market           | address | listPrice | beds  | sqft  | yearBuilt | description | daysOnMarket | agentName | agentPhone | primaryPhoto |
| ---------------- | ------- | --------- | ----- | ----- | --------- | ----------- | ------------ | --------- | ---------- | ------------ |
| Indianapolis, IN | 99.8%   | 100%      | 91.7% | 86.6% | 89.8%     | 98.8%       | 100%         | 99%       | 92.6%      | 99.7%        |
| Dallas, TX       | 100%    | 100%      | 88.8% | 88.5% | 90.1%     | 99.2%       | 99.8%        | 97.3%     | 91.6%      | 98.6%        |
| Cleveland, OH    | 99.9%   | 100%      | 96.1% | 76.4% | 95.2%     | 98.6%       | 43.3%        | 99.5%     | 96.9%      | 99.8%        |
| 46201            | 99.7%   | 100%      | 85.7% | 68.3% | 85.7%     | 99.2%       | 100%         | 99.2%     | 96.9%      | 99.4%        |

Most common matched keyword groups:

- **Indianapolis, IN:** investor opportunity (306), as-is (203), sweat equity (145), vacant (129), needs work (67)
- **Dallas, TX:** investor opportunity (328), as-is (227), vacant (167), sweat equity (145), priced to sell (123)
- **Cleveland, OH:** investor opportunity (515), vacant (232), tenant occupied (214), as-is (212), sweat equity (116)
- **46201:** investor opportunity (37), vacant (26), as-is (17), sweat equity (14), tenant occupied (11)

Edge cases (live):

- unknown city "Qzxvbnmtown, IN" → **LOCATION_NOT_FOUND** ✅
- minPrice $900M in Indianapolis → **total=0, yielded=0** ✅
- ZIP 99999 (not assigned) → **LOCATION_NOT_FOUND** ✅

Total for the live suite: 69 requests, 0 retries, 0 failures, 0 blocked responses.

Blocked and rate-limited responses (403/429), retries with backoff, Retry-After, 5xx, non-JSON 200s and GraphQL errors can't be triggered on demand against the live site, so they are covered by the unit tests in `http.test.js` and `realtor.test.js` with simulated responses.

## 3. Front end: Apify input form, output tables and README

| Check                                    | How                                                                                                                                                                                                                                                                      | Result                                                                          |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Input / dataset / output schemas valid   | `apify validate-schema` (CLI 1.14.0) and `npx apify-cli@1 validate-schema` (same as CI)                                                                                                                                                                                  | ✅ "Input schema is valid", "Dataset schema is valid", "Output schema is valid" |
| Input form well-formed                   | `schemas.test.js`: every field has title/description/type, valid editor for its type, default type matches, defaults within min/max, select enums have titles                                                                                                            | ✅                                                                              |
| Prefilled/default input works            | Schema defaults pass `normalizeInput` with no errors, prefill locations parse; **local `apify run` with the prefill (Indianapolis, IN): exit 0, 500 listings, 30 s**                                                                                                     | ✅                                                                              |
| Every view field exists in real output   | `schemas.test.js` checks all 4 dataset views (overview, signals, contacts, details) against `samples/sample-output.json` (10 real records from the local runs). Every overview column is populated in ≥ 1 record, and `toOutput()` keys exactly equal the dataset schema | ✅                                                                              |
| Every input field is used and documented | `schemas.test.js`: each input property is read in `src/` and appears in the README                                                                                                                                                                                       | ✅                                                                              |
| README / PRICING markdown lint           | `markdownlint-cli2` 0.24.2, default rules except MD013 (line length), MD033 (inline HTML), MD041 (Apify READMEs start with H2)                                                                                                                                           | ✅ 0 issues                                                                     |
| Formatting / lint / syntax               | `prettier --check`, `eslint .`, `node --check src/*.js`                                                                                                                                                                                                                  | ✅                                                                              |
| Visual render of the input form          | **Not done.** There's no browser on the dev box and the Apify Console form can't be rendered locally. What was validated instead is listed above. The form will be checked visually in the Console after upload (section 5).                                             | ⚠️                                                                              |

## 4. Local `apify run` scenarios (no Apify account, no proxy)

| #   | Scenario                                                          | Input                                                                                  | Expected                                                     | Result                                                                          |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 1   | Prefilled input                                                   | `{"locations":["Indianapolis, IN"]}`                                                   | Success, non-empty                                           | ✅ exit 0, 500 listings (cap), 4,801 scanned, 30 s                              |
| 2   | Monitor run 1 (baseline)                                          | 46201, `onlyNewOrPriceCut`, score ≥ 0                                                  | All matches saved as `new`                                   | ✅ 301 listings                                                                 |
| 3   | Monitor run 2                                                     | same                                                                                   | Nothing new                                                  | ✅ 0 listings, message "No new listings or new price cuts since the last run."  |
| 4   | Monitor price cut (simulated by raising 40 stored prices by $10k) | same                                                                                   | Those listings come back as `price_cut` with `previousPrice` | ✅ 29 listings, all `price_cut` (the other 11 were pending/filtered)            |
| 5   | All locations invalid                                             | `"bad place"`, `"Qzxvbnmtown, IN"`, `"123"`                                            | Clean failure with reasons                                   | ✅ exit 1, "No location could be searched", per-location reasons in RUN_SUMMARY |
| 6   | One bad + one good location                                       | `"Qzxvbnmtown, IN"`, 46201, `maxTotalResults: 5`                                       | Good one succeeds                                            | ✅ exit 0, 5 listings, "1 failed/invalid"                                       |
| 7   | Invalid price range                                               | min $300k > max $100k                                                                  | Input error                                                  | ✅ exit 1, "maxPrice must be greater than minPrice"                             |
| 8   | Empty result                                                      | 46201, min price $90M                                                                  | Success, 0 results, helpful message                          | ✅ exit 0, 0 listings                                                           |
| 9   | Filters (sample input)                                            | Dallas + Cleveland, `requireKeywordMatch`, cut ≥ 3%, SFH/MFH, ≤ $400k, 15 per location | 15 + 15                                                      | ✅ 30 listings, 22 s                                                            |

Issue found and fixed during these runs: with `requireKeywordMatch` on, custom `keywords` used to _replace_ the built-in phrases, which returned 0 results and would confuse users. Now any built-in or custom keyword counts.

## 5. Apify platform (after the test log was committed and CI was green)

Test log commit: [`5780401`](https://github.com/apadma1/apify-actors/commit/57804019eb52d4bdf05fbe4a67afb87d23bbfbd2), CI [run 48605044647](https://github.com/apadma1/apify-actors/actions/runs/48605044647) ✅. Then:

| Step                   | Result                                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apify push` (private) | ✅ Actor [`anishp2008/motivated-seller-listings-scraper`](https://console.apify.com/actors/J83SCdDRs8q8EjdUj), build 1.0.1 succeeded and is tagged `latest`. The first two push attempts were rejected by the platform (title > 63 chars, description > 300 chars). Both were shortened, and `schemas.test.js` now enforces those limits. |
| Store settings         | SEO title/description set, categories Real estate + Lead generation, example input (Indianapolis + Dallas, score ≥ 35, 50 per location), default run options 512 MB / 3600 s. **Pricing not set, Actor not published** (payout setup pending).                                                                                            |
| Visibility             | Private (`isPublic: false`)                                                                                                                                                                                                                                                                                                               |

Platform runs (Apify datacenter, **no proxy**):

| Run                                                                                            | Input                                                 | Status       | Locations (available → scanned → saved)                 | Requests / retries / blocked | Run time | Compute units                                  |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------ | ------------------------------------------------------- | ---------------------------- | -------- | ---------------------------------------------- |
| [edAHKkHLRnsiLr4wJ](https://console.apify.com/actors/J83SCdDRs8q8EjdUj/runs/edAHKkHLRnsiLr4wJ) | Prefilled: Indianapolis, IN                           | ✅ SUCCEEDED | 4,836 → 4,799 → 500 (cap)                               | 25 / 0 / 0                   | 65 s     | 0.0091 CU (≈ $0.0027 incl. 500 dataset writes) |
| [BxntYFFTLFsPewRQk](https://console.apify.com/actors/J83SCdDRs8q8EjdUj/runs/BxntYFFTLFsPewRQk) | Sample input: Dallas, TX + Cleveland, OH with filters | ✅ SUCCEEDED | Dallas 1,550 → 1,545 → 15; Cleveland 1,788 → 1,777 → 15 | 17 / 0 / 0                   | 28 s     | 0.0038 CU                                      |

- Realtor.com did **not** block Apify datacenter IPs. The automatic Apify Proxy fallback was never needed.
- The dataset's `overview` view returned exactly the 19 columns defined in `dataset_schema.json` (photo, score, level, address, city, state, ZIP, price, cut %, cut $, DOM, keywords, beds, baths, sqft, built, agent, agent phone, URL).
- The prefilled run finishes in about 1 minute with a non-empty dataset, well within the Store's daily QA limit (5 minutes).
- Cosmetic: the run's final status message in the API still reads "Saved N listings so far…" instead of the "Done: …" exit message.

## Known limitations

- **Single source (Realtor.com).** If Realtor.com changes or blocks its search API, the Actor stops working until it's updated. Redfin's public GIS endpoint works as a fallback candidate but isn't implemented. Zillow was rejected because of heavy bot protection.
- **Price-cut data is the latest cut only.** Realtor.com's `price_reduced_amount` equals the most recent change, not the total reduction from the original price. Monitor mode builds its own price history across runs.
- **Days on market** comes from the list date, which resets on relists. When a price change predates the list date, the earlier date is used. Some MLSs publish no list date (Cleveland: 43% filled), so those listings can't earn DOM points.
- **~1–2% of listings may be missed** in very large markets, because of ties in the sort order (Dallas: 92 duplicates out of 5,515). Searches are capped at ~10,000 listings, so use cities or ZIPs rather than big states.
- Keyword matching is regex-based on English remarks. It can produce false positives (e.g. "investor" in an unrelated sentence) and miss creative phrasing. Every point is listed in `motivationSignals` so users can judge for themselves.
- Works from Apify datacenter IPs today (section 5). If Realtor.com starts blocking, the Actor falls back to Apify Proxy automatically on a 403/429. Residential proxy would add cost.
- Agent contact fields are business contact details from public listings. Users must follow TCPA/CAN-SPAM/DNC rules when contacting agents.
