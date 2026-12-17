# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) per Actor.

## [Unreleased]

### Fixed

- **career-site-jobs-scraper**: **Remote jobs only** treated Ashby and SmartRecruiters hybrid roles as remote, because those feeds set `isRemote: true` on hybrid jobs. The filter now follows the workplace type (`remote` / `hybrid` / `onsite`) and falls back to the remote flag only when the workplace is unknown. Keyword, location and posted-within filters are covered by unit tests.
- **motivated-seller-listings-scraper**: monitor mode recorded every scanned listing, including ones that failed the score or keyword filters, so a home that later crossed the score threshold was treated as already seen and never returned. It also skipped saving monitor state when `maxTotalResults` or the spend limit stopped the run, so the next run returned (and charged for) the same listings. State is now saved for listings that were actually returned, including when a cap stops the run early. Listings that were filtered out or that fell past a cap stay unmarked.
- **career-site-jobs-scraper**: Workday and SmartRecruiters fetched every job detail on a page (20 and 100 postings) before `maxJobsPerCompany` could stop the run. A 2-job SmartRecruiters run downloaded the whole first page and took about 100 seconds. Detail requests now stop between batches once the cap is reached. Adapter and input-schema tests cover the cap and the Apify form.

### Added

- **motivated-seller-listings-scraper** 1.0.0 (Actor #2): finds motivated-seller homes for sale on Realtor.com by city, ZIP or state. Each listing gets an explainable 0–100 motivation score from 21 distress-keyword groups (as-is, fixer upper, investor special, cash only, estate sale, probate, …), latest price cut, days on market and foreclosure/investor flags. Filters cover price, beds, property type, DOM, price cut %/$ and keywords. Monitor mode returns only new listings and new price cuts. Output includes agent/broker contact and photos. Charges per matched listing (pay-per-event event `listing`). Four dataset views (Motivated sellers, Score & price cuts, Agent contacts, Full details).
- **motivated-seller-listings-scraper**: 52 unit tests (backend and front-end schema checks), live integration tests for Indianapolis, Dallas, Cleveland and ZIP 46201, and a test report in `docs/tests/motivated-seller-listings-scraper-TEST_REPORT.md`.
- **motivated-seller-listings-scraper** uploaded to Apify as `anishp2008/motivated-seller-listings-scraper` ([console](https://console.apify.com/actors/J83SCdDRs8q8EjdUj)), build 1.0.1, private. Platform runs for Indianapolis, Dallas and Cleveland succeeded without a proxy. Store metadata (SEO, categories Real estate + Lead generation, example input) is set. Pricing and publishing are pending.
- Source research in `docs/BUILD_LOG.md`. Realtor.com was chosen over Zillow (blocked by PerimeterX) and Redfin (no price-cut data, region IDs needed).

### Changed

- **career-site-jobs-scraper**: dependencies updated: ESLint 9 → 10 (dev, Dependabot #4, merged) and undici 7.30.5 → 8.14.1 (Dependabot #5, applied on `main` in f78ee3a after its PR hit a lockfile conflict). Re-pushed to Apify as build 1.0.4.
- Redesigned the repository README: header with badges (CI, MIT license, Node.js, Apify SDK), Actors table with status, roadmap, quick start, repository structure and development workflow.
- **career-site-jobs-scraper**: rewrote the Apify Store README with sections on features, use cases, supported ATS platforms and URL formats, a step-by-step tutorial, input and output reference tables, monitor mode, pay-per-event pricing by plan tier, integrations, FAQ and support (GitHub issues). Uploaded to Apify build 1.0.3 (Actor stays private).

## [0.1.0] - 2026-12-09

### Added

- **career-site-jobs-scraper** 1.0 uploaded to Apify as `anishp2008/career-site-jobs-scraper` ([console](https://console.apify.com/actors/LKy6LGPBpC5QcW8gj)); first build succeeded on the platform and a live run returned 59 jobs from 6 career sites for about $0.0007 of platform usage.
- Store metadata: SEO title/description, categories (Jobs, Lead generation) and example run input.
- **career-site-jobs-scraper** 1.0.0: scrape job postings from Workday, Greenhouse, Lever, Ashby, SmartRecruiters and Workable career sites; ATS auto-detection from company careers pages; keyword/location/remote/date filters; monitor mode (only new jobs); pay-per-event charging per job; retries, rate limiting and proxy support; dataset and output schemas; unit tests.
- Repository scaffold: README, MIT license, CI workflow, issue/PR templates, contributing guide, security policy, code of conduct, Dependabot, EditorConfig and Prettier config.
- Development log in `docs/BUILD_LOG.md`.

[0.1.0]: https://github.com/apadma1/apify-actors/releases/tag/v0.1.0
