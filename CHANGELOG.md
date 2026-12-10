# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html) per Actor.

## [Unreleased]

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
