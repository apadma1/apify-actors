# Apify Actors

[![CI](https://github.com/apadma1/apify-actors/actions/workflows/ci.yml/badge.svg)](https://github.com/apadma1/apify-actors/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Open-source web-scraping and data-extraction tools ("Actors") built for the [Apify](https://apify.com) platform by [Anish Padma](https://github.com/apadma1).

Each Actor turns a public website or API into clean, structured data (JSON, CSV, Excel) that you can run on demand, on a schedule, or from code and AI agents. The goal is small, reliable, low-maintenance tools that target **public data only**: no logins, no personal data, no heavily bot-protected sites.

## Actors

| Actor | What it does | Store |
| --- | --- | --- |
| [Career Site Jobs Scraper](actors/career-site-jobs-scraper) | Open jobs from company career sites on Workday, Greenhouse, Lever, Ashby, SmartRecruiters and Workable — normalized fields, salary ranges, ATS auto-detection and a "new jobs only" monitor mode. | Uploaded to Apify as [anishp2008/career-site-jobs-scraper](https://console.apify.com/actors/LKy6LGPBpC5QcW8gj); Store listing pending (private until payout details are added) |

## Tech stack

- **Runtime:** Node.js 22+ (ES modules)
- **Platform:** [Apify SDK for JavaScript](https://docs.apify.com/sdk/js/) v4 and the [Apify CLI](https://docs.apify.com/cli/)
- **HTTP:** [undici](https://github.com/nodejs/undici) with proxy support, retries and per-host rate limiting
- **Quality:** ESLint, Prettier, Node's built-in test runner, GitHub Actions CI, Dependabot

## Repository layout

```
actors/<actor-name>/   # one self-contained Apify Actor per folder
  .actor/              # actor.json, input/dataset/output schemas, Dockerfile
  src/                 # source code
  test/                # unit tests
  README.md            # the Apify Store listing
docs/BUILD_LOG.md      # dated development log
```

## Run an Actor locally

```bash
npm install -g apify-cli          # once
cd actors/<actor-name>
npm install
npm test                          # unit tests
apify run --input '{"...": "..."}'  # or edit storage/key_value_stores/default/INPUT.json
```

Results are written to `storage/datasets/default/`. No Apify account is needed to run locally.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Anish Padma
