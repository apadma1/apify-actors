<div align="center">

# 🕷️ Apify Actors

**Reliable web-scraping and data-extraction tools for the [Apify](https://apify.com) platform.**

Each Actor turns a public website or API into clean, structured data (JSON, CSV, Excel) that you can run on demand, on a schedule, or from code and AI agents.

[![CI](https://github.com/apadma1/apify-actors/actions/workflows/ci.yml/badge.svg)](https://github.com/apadma1/apify-actors/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Apify SDK](https://img.shields.io/badge/Apify%20SDK-v4-FF9013?logo=apify&logoColor=white)](https://docs.apify.com/sdk/js/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

## ✨ About

This repository is maintained by [Anish Padma](https://github.com/apadma1). It focuses on **small, reliable, low-maintenance Actors that use public data only**: no logins, no private data and no heavily bot-protected sites. Every Actor is a self-contained project with its own input/output schemas, tests and Store README, and a GitHub Actions workflow checks all of them on every push and pull request.

## 📦 Actors

| Actor                                                                             | Description                                                                                                                                                                                                                                                                                                                            | Status                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [**Career Site Jobs Scraper**](actors/career-site-jobs-scraper)                   | Scrapes open jobs from company career sites on **Workday, Greenhouse, Lever, Ashby, SmartRecruiters and Workable**. Output is normalized (salary ranges, locations, remote flag, posted date, full description). It can auto-detect the ATS from a company's own careers page and has a "new jobs only" monitor mode.                  | 🔒 Uploaded to Apify as [`anishp2008/career-site-jobs-scraper`](https://console.apify.com/actors/LKy6LGPBpC5QcW8gj). Private for now, coming soon to the Apify Store                                                    |
| [**Motivated Seller Listings Scraper**](actors/motivated-seller-listings-scraper) | Finds **motivated-seller homes for sale** (as-is, fixer upper, investor special, cash only, estate sale, price cuts, long days on market) in any US city, ZIP or state. Each listing gets an explainable 0–100 motivation score, price-cut data, agent contact and photos. Monitor mode returns only new listings and new price drops. | 🔒 Tested ([report](docs/tests/motivated-seller-listings-scraper-TEST_REPORT.md)) and uploaded as [`anishp2008/motivated-seller-listings-scraper`](https://console.apify.com/actors/J83SCdDRs8q8EjdUj). Private for now |

## 🗺️ Roadmap

- [x] **Motivated seller real estate listings**: as-is / fixer-upper / price-cut homes with a motivation score

Planned Actors, based on [niche research](docs/BUILD_LOG.md) of the Apify Store:

- [ ] **Shopify App Store**: app listings, ratings and reviews
- [ ] **US government contracts & grants**: SAM.gov, USAspending, Grants.gov
- [ ] **Google Ads Transparency**: advertisers and ads from the Ads Transparency Center
- [ ] **Chrome Web Store**: extension metadata

## 🚀 Quick start

```bash
git clone https://github.com/apadma1/apify-actors.git
cd apify-actors/actors/career-site-jobs-scraper

npm install -g apify-cli      # once
npm ci                        # install dependencies

# Run the Actor locally with the default input
apify run --input '{"careerSiteUrls":["https://boards.greenhouse.io/airbnb"],"maxJobsPerCompany":10}'
```

Results are written to `storage/datasets/default/`. You can also put input in `storage/key_value_stores/default/INPUT.json`. No Apify account is needed to run locally.

## 🗂️ Repository structure

```
.
├── .github/                  # CI workflow, Dependabot, issue & PR templates
├── actors/
│   ├── career-site-jobs-scraper/
│   │   └── …                 # same layout as below
│   └── motivated-seller-listings-scraper/
│       ├── .actor/           # actor.json, input/dataset/output schemas, Dockerfile
│       ├── src/              # source code (HTTP client, ATS detection, adapters)
│       ├── test/             # unit tests (node:test); test/live = opt-in live tests
│       ├── samples/          # sample input, output and run summary
│       ├── PRICING.md        # proposed pay-per-event pricing
│       └── README.md         # Apify Store listing
├── docs/
│   ├── BUILD_LOG.md          # dated development log
│   └── tests/                # per-Actor test reports
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

## 🛠️ Development workflow

Run these from an Actor folder, for example `actors/career-site-jobs-scraper`:

| Command                 | What it does                                             |
| ----------------------- | -------------------------------------------------------- |
| `npm ci`                | Install locked dependencies                              |
| `npm test`              | Run unit tests (`node:test`)                             |
| `npm run lint`          | Lint with ESLint                                         |
| `npm run format:check`  | Check formatting with Prettier (`npm run format` to fix) |
| `apify run`             | Run the Actor locally                                    |
| `apify validate-schema` | Validate the input, dataset and output schemas           |

**Tech stack:** Node.js 22+ (ES modules) · [Apify SDK for JavaScript](https://docs.apify.com/sdk/js/) v4 · [Apify CLI](https://docs.apify.com/cli/) · [undici](https://github.com/nodejs/undici) (proxy support, retries, per-host rate limiting) · ESLint · Prettier · GitHub Actions · Dependabot

## 🤝 Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). For security issues, see [SECURITY.md](SECURITY.md).

## 📄 License

[MIT](LICENSE) © 2026 Anish Padma
