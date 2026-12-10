# Build Log

A dated log of what was explored, decided and built in this project.

## 2026-12-10 — Audit: remote-only filter and monitor state

- Re-ran `npm ci`, ESLint, Prettier, `node --check`, unit tests and `apify-cli validate-schema` for both Actors. Before the fixes: career site 35/35, motivated seller 52/52. Schemas valid. `npm audit` still reports 8 moderate issues in `css-what` via `apify` → Crawlee → Cheerio. The Actors do not parse CSS, and the only npm fix is downgrading `apify` to 2.3.2, which would break the SDK v4 code. Left as-is.
- Live probes (2 jobs each, descriptions on): Greenhouse/Airbnb, Lever/Palantir, Ashby/OpenAI, Workday/Salesforce, SmartRecruiters/Ubisoft, Workable/Hugging Face. 12 jobs, 12 requests, 0 failures. Linear careers auto-detected as Ashby; Figma careers as Greenhouse. Realtor.com ZIP 46201: 364 listings available, 12 of the first 40 scored ≥ 25, agent and photo present. `NotARealCity, ZZ` returned location-not-found and did not throw.
- **Bug:** Ashby's OpenAI board returns `workplaceType: "hybrid"` with `isRemote: true`. **Remote jobs only** used `isRemote`, so hybrid roles were kept. The filter now requires a remote workplace when the ATS names one.
- **Bug:** motivated-seller monitor mode wrote every scanned listing into the seen-state, including ones rejected by the score filter, and it did not save that state at all when `maxTotalResults` or the spend limit stopped the run. Returned listings are now remembered even when a cap stops the run; filtered and over-cap listings are not.
- Dependabot PRs #1 (`actions/setup-node` 4 → 7) and #2 (`actions/checkout` 4 → 7) are still open. CI on v4 is green. PR #5 (undici 8.14.1) is already on `main`.

## 2026-12-10 — Audit: both Actors, live ATS runs, detail-fetch cap

- **Install / CI steps locally:** `npm ci`, ESLint, Prettier, `node --check`, unit tests and `apify-cli validate-schema` passed for both Actors before any code change (career site 18/18, motivated seller 52/52). Latest GitHub CI on `main` was green.
- **Live probes:** Greenhouse (Airbnb), Lever (Palantir), Ashby (OpenAI), Workday (Salesforce), SmartRecruiters (Ubisoft), Workable (Hugging Face) and Linear careers (auto-detected as Ashby) all returned jobs with descriptions. Realtor.com GraphQL for ZIP 46201 returned listings (364 available, 72 of the first 200 scored ≥ 25) with address, price cut, agent and photo. No selector or API break.
- **Bug:** with descriptions on, SmartRecruiters and Workday enriched an entire API page before yielding, so `maxJobsPerCompany` did not limit detail requests. Ubisoft (245 open jobs, page size 100) took ~100 s and ~100 detail requests to return 2 jobs. Fixed by yielding between batches of `detailConcurrency`.
- **After the fix:** local run of all 6 ATS plus Linear (auto-detected Ashby), max 2 jobs, descriptions on: 14 jobs, 16 HTTP requests, 0 failures, ~3 s. `apify run --input` for Airbnb returned 2 jobs. Monitor mode on Hugging Face remembered the first 2 jobs; the next run skipped them and filled the cap with jobs not returned yet (skipped jobs do not count against the cap). README and input copy that said the first monitor run "returns everything" now say the caps still apply. Motivated-seller run for ZIP 46201: 364 listings available, 3 saved, 1 request, 0 blocks; `NotARealCity, ZZ` was skipped and the run still succeeded.
- **Not changed:** `npm audit` reports 8 moderate issues in `css-what` via `apify` → Crawlee → Cheerio. The Actors do not parse CSS. npm's only suggested fix is downgrading `apify` from 4.0.0 to 2.3.2, which would break the SDK v4 code. Left as-is.
- **Dependabot:** open PRs #1 (`actions/setup-node` 4 → 7) and #2 (`actions/checkout` 4 → 7) still apply; CI on v4 is green, so they were not rolled into this fix. PR #5 (undici 8.14.1) is already on `main` and is stale. The motivated-seller Actor was missing from `dependabot.yml`; it is included now.

## 2026-12-09 — Evaluating "excess proceeds" surplus-funds recovery (rejected)

- **Idea:** from a viral Instagram reel — find former owners owed surplus funds after county tax/foreclosure sales, help them file claims, take a percentage.
- **Findings:** the money is real, but the business is not automatable or low-risk:
    - Each deal needs outreach to a stranger and a signed (sometimes notarized) contract.
    - AI-voice cold calls to cell phones need prior consent (FCC, 2024); Indiana requires telephone-solicitor registration.
    - Many states cap or ban finder fees (e.g. Indiana 10%, IC 6-1.1-24-7.5; Texas bans non-attorney fees; Oregon voids these agreements).
    - Typical claims are a few thousand dollars, payouts take months, and competition is heavy.
- **Decision:** rejected.

## 2026-12-09 — Researching hands-off income options

- Compared AI "money printer" pitches, trading/prediction-market bots, digital templates, ad-supported tool sites and data-tool marketplaces.
- Many "passive AI income" offers are scams (the FTC acted against one in 2025); trading bots need significant capital.
- **Decision:** build paid data-extraction tools on the **Apify Store** — Apify handles hosting, billing and payouts; the work is code that can be built and maintained incrementally.

## 2026-12-09 — Apify monetization basics

- Pricing model: **pay-per-event (PPE)** — the Actor charges for events such as "job saved".
- Developer profit = 80% of revenue (Apify keeps a 20% commission) minus platform usage costs of paying users' runs; free-plan users' runs don't count either way.
- Payouts: monthly invoice on the 11th; minimum $20 via PayPal/Wise ($100 other methods); identity (KYC) verification required.
- Store QA runs each public Actor daily with its prefilled input; it must succeed with a non-empty dataset within 5 minutes.

## 2026-12-09 — Niche research on the Apify Store

Method: queried the public Apify Store API (`api.apify.com/v2/store`, ~134k Actors) for ~120 search terms and compared 30-day users, ratings, review counts and prices of the top results, then checked each target site's robots.txt and bot protection. Ranked by expected revenue × low maintenance:

| #   | Niche                                                                                       | Demand evidence (users in last 30 days)                                                                                                                                                                 | Gap                                                                                                      | Maintenance                                                                         |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1   | **Company career-site jobs (Workday, Greenhouse, Lever, Ashby, SmartRecruiters, Workable)** | fantastic-jobs/career-site-job-listing-api 1,672 (★4.1, $0.012/job); factpipe/ats-jobs-feed 256; yugenox/ats-jobs-search 222; fantastic-jobs/workday-jobs-api 189; glitchbound/workday-jobs-scraper 123 | Most single-ATS tools have 0–1 reviews; few cover all ATSs with one schema; leader is 8× pricier per job | Low: public JSON job-board APIs, no login, no personal data                         |
| 2   | Shopify App Store apps & reviews                                                            | alwaysprimedev/shopify-app-store-scraper 73, 0 reviews                                                                                                                                                  | Incumbent charges $0.05/item (very high)                                                                 | Low–medium: server-rendered HTML, robots.txt only blocks internal/login paths       |
| 3   | US government contracts & grants (SAM.gov, USAspending, Grants.gov)                         | fortuitous_pirate/sam-gov-scraper 43; talcoe/us-government-bids-rfps 29; scrapesage/sam-gov-scraper 24                                                                                                  | No reviewed leader; jungle_synthesizer/samgov-scraper rated ★1.0                                         | Low: official public APIs (SAM.gov needs a free user key)                           |
| 4   | Google Ads Transparency Center                                                              | scrapesage 1,597; silva95gustavo 1,572 (★5.0, 20 reviews); solidcode ★1.9                                                                                                                               | Real demand, weak #3                                                                                     | Medium–high: Google property, internal RPC, stricter terms                          |
| 5   | Chrome Web Store extensions                                                                 | calm_builder 59; automation-lab reviews 36; vujeen 26 — all unreviewed                                                                                                                                  | No quality leader                                                                                        | Medium: robots.txt disallows /search and review pages, so sitemap/detail pages only |
| 6   | Substack publications & posts                                                               | automation-lab/substack-scraper 186; sourabhbgp 63 — unreviewed                                                                                                                                         | Thin competition                                                                                         | Low: public JSON endpoints; author data is person-adjacent                          |
| 7   | EU/UK public tenders (TED, Contracts Finder)                                                | memo23/ted-tenders-scraper 25; ciel_labs UK 18; dltik/ted-europa ★3.0                                                                                                                                   | Small but B2B                                                                                            | Low: official APIs                                                                  |
| 8   | FAA aircraft registry (aerospace tie-in)                                                    | 2–3 total users for existing Actors                                                                                                                                                                     | Little demand                                                                                            | Very low (bulk file), but owner names of private aircraft are personal data         |

Rejected: Product Hunt (Cloudflare challenge, HTTP 403), Yelp/G2/Indeed (heavy bot protection and legal risk), YouTube transcripts (large demand but frequent blocking), Craigslist (terms enforced in court), LinkedIn/Instagram/Facebook/Amazon (crowded and legally fraught).

## 2026-12-09 — Actor #1: Career Site Jobs Scraper

- **Why this one:** the biggest proven demand among low-maintenance, login-free, non-personal data sources; employers publish these feeds to be distributed.
- **Built:** `actors/career-site-jobs-scraper` — Apify SDK v4 (Node 22, ES modules), undici HTTP client with per-host rate limiting, exponential-backoff retries (429/5xx/timeouts, Retry-After), optional Apify Proxy, per-site error isolation, RUN_SUMMARY record, pay-per-event `job` charging that stops at the user's spending limit, ATS auto-detection from company careers pages, filters, and monitor mode backed by a named key-value store.
- **Tests:** 18 unit tests (URL parsing, ATS detection, HTML-to-text, Workday relative dates) pass; input, dataset and output schemas validate with `apify validate-schema`.
- **Local runs with `apify run` against live sites:**
    - 7 sources (Greenhouse/Airbnb, Lever/Palantir, Ashby/OpenAI, Workday/Salesforce, SmartRecruiters/Ubisoft, Workable/Hugging Face, plus linear.app/careers auto-detected as Ashby), 3 jobs each with descriptions: 21 unique jobs, 0 errors.
    - Workday/Salesforce paging without descriptions: 120 jobs in ~9 s.
    - Invalid URL and a page with no ATS were skipped with clear warnings while the rest of the run succeeded.
    - Monitor mode: a second run returned only jobs not seen before (e.g. Figma 0 new / 10 already seen).
- **Proposed pricing:** $1.50 per 1,000 jobs (FREE/BRONZE), $1.20 (SILVER), $1.00 (GOLD); Actor start $0.00005.
- **Next:** publish to the Apify Store and add the Store link here.

## 2026-12-09 — PR merged, uploaded to Apify, platform tests

- PR #3 (Actor #1) merged into `main`; CI green.
- Apify username set to `anishp2008`. Pushed with the Apify CLI: Actor `anishp2008/career-site-jobs-scraper` ([console](https://console.apify.com/actors/LKy6LGPBpC5QcW8gj)), build 1.0.1 **succeeded**.
- **Platform run 1** (6 career sites, 10 jobs each, descriptions on, 256 MB): SUCCEEDED, 59 jobs (greenhouse 10, ashby 10, lever 10, workday 10, smartrecruiters 10, workable 9), all with descriptions; ~59 s; 0.0041 compute units, ~$0.0007 platform usage.
- **Platform run 2** (the prefilled Store-test input: Airbnb + OpenAI, 20 jobs each): SUCCEEDED in ~3 s, ~$0.0001 — well inside Apify's 5-minute daily-test limit.
- Store metadata set via API (SEO title/description, categories, example input). **Pay-per-event pricing could not be set via API**: Apify requires payout/billing details first (`cannot-monetize-without-payout-billing-info`). The Actor is therefore still private; it will not be published free.
- **Next (owner):** add payout billing details, set pricing from `actors/career-site-jobs-scraper/PRICING.md`, publish.

## 2026-12-09 — Polished Apify Store README

- Rewrote `actors/career-site-jobs-scraper/README.md` following Apify's [README best practices](https://docs.apify.com/actors/publishing/actor-readme): top-level section headings start at H2 (the Store page already shows the Actor name as H1), keyword-led headings, input and output tables, a real sample output, monitor-mode explanation, tiered pay-per-event pricing phrased so it's accurate before pricing is configured, integrations, FAQ (including legality and limits) and a support link to GitHub issues.
- Pushed with the Apify CLI: build 1.0.3 (after a Prettier fix) succeeded. The new README was verified through the API on that build. The Actor is still private and no pricing was set.

## 2026-12-10 — GitHub redesign, Dependabot review, platform re-test

- **GitHub login check:** the authenticated GitHub account still reports `apadma1`, and `github.com/anishp2008` returns 404, so all `apadma1` links were left unchanged.
- **Repository README redesigned:** centered header, shields.io badges, About, Actors table with status (private, coming soon to the Apify Store), roadmap (Shopify App Store, US government contracts & grants, Google Ads Transparency, Chrome Web Store), quick start, repository structure, development workflow commands, contributing and license.
- **Changelog:** the Unreleased entry about the Store README now says build 1.0.3 (the Prettier fix), instead of 1.0.2.
- **Dependabot #4** (ESLint 9 → 10, dev-dependencies): CI green, lint and 18 unit tests passed locally, **merged** (squash, 0a98f49).
- **Dependabot #5** (undici 7.30.5 → 8.14.1): CI green; lint, formatting and 18 unit tests passed; local `apify run` across all 6 ATS returned 30 jobs with no errors. The PR could not be merged (lockfile conflict after #4), so the same bump was applied on `main` directly (f78ee3a). PR #5 is still open and can be closed.
- **Apify token:** `users/me` returned HTTP 200 (Apify username `anishp2008`), so the token still works.
- **Apify build 1.0.4** (includes the undici 8 bump): succeeded.
- **Platform run, prefilled input** (Airbnb + OpenAI, 20 jobs each): SUCCEEDED, 40 jobs (greenhouse 20, ashby 20), 3.8 s, ~$0.00013.
- **Platform run, multi-ATS** (Salesforce/Workday, Airbnb/Greenhouse, Palantir/Lever, OpenAI/Ashby, Ubisoft/SmartRecruiters, Hugging Face/Workable; 10 jobs each, descriptions on): SUCCEEDED, 59 jobs (workday 10, greenhouse 10, lever 10, ashby 10, smartrecruiters 10, workable 9 — Hugging Face lists 9), 56.9 s, ~$0.00074, 126 HTTP requests, 0 retries, 0 failures.
- No pricing set and Actor left private (owner is setting up PayPal payouts).

## 2026-12-10 — Actor #2: Motivated Seller Listings Scraper (built and tested before upload)

- **Idea:** the useful part of the "Claude + Zillow" wholesaling video. Instead of doing deals, sell the data investors and wholesalers want: for-sale homes showing motivated-seller signals.
- **Competitors (Apify Store API):** general Zillow scrapers dominate (maxcopell/zillow-detail-scraper 1,235 users/30d at $0.0036, maxcopell/zillow-scraper 699 at $0.0023). Realtor.com scrapers are smaller (epctex 116, memo23 93; $0.001–0.0015/listing). About a dozen "motivated seller" Actors exist, all with 0–16 users/30d at $0.0035–0.012/record. The niche is real but small, so the edge has to be quality.
- **Sources tested:** Zillow returned 403 + PerimeterX captcha (rejected). Redfin GIS JSON works but needs internal region IDs (its autocomplete returned 403) and has no price-cut amounts (kept as a fallback). **Realtor.com public search GraphQL** works without login or cookies and returns remarks, list date, latest price change, flags, agent and photos, 200 per request (chosen).
- **Built:** `actors/motivated-seller-listings-scraper`. Includes location parsing (ZIP / City, ST / state), a rate-limited HTTP client with retries and automatic Apify Proxy fallback on 403/429, an explainable scoring engine, filters, monitor mode with tracked price history, 4 dataset views, a Store README and PRICING.md (proposed $0.003 per matched listing).
- **Bug caught by live tests:** the default Realtor.com sort reshuffles between pages, and sorting by list date alone lost 28% of Cleveland (null list dates). Fixed with price-then-date sorting; coverage is now 98.3–99.3% per market.
- **Tests (before any upload):** 52/52 unit tests (Node 22 and 24); 8/8 live tests. Live full scans: Indianapolis 4,801 listings → 850 matches; Dallas 5,423 → 1,020; Cleveland 2,116 → 279; ZIP 46201 357 → 99. Zero blocks or retries. 9/9 local `apify run` scenarios, schema validation, README lint. Full log: [`docs/tests/motivated-seller-listings-scraper-TEST_REPORT.md`](tests/motivated-seller-listings-scraper-TEST_REPORT.md).

## 2026-12-10 — Actor #2 uploaded to Apify (private) and tested on the platform

- After the test log commit (`5780401`) passed CI, ran `apify push`: [`anishp2008/motivated-seller-listings-scraper`](https://console.apify.com/actors/J83SCdDRs8q8EjdUj), build 1.0.1. The platform enforces title ≤ 63 and description ≤ 300 characters; both were shortened and are now unit-tested.
- Platform runs with no proxy: prefilled Indianapolis run (4,799 scanned → 500 saved, 65 s, 0.009 CU) and Dallas + Cleveland with filters (30 saved, 28 s, 0.004 CU). Zero blocks or retries.
- Store settings: SEO title/description, categories Real estate + Lead generation, example input, 512 MB / 3600 s defaults. Pricing ($0.003 per listing proposed in PRICING.md) and publishing wait for payout setup.
