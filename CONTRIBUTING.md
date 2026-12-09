# Contributing

Thanks for your interest in improving these Actors!

## Ground rules

- Target **public data only**. No scrapers that require a login, bypass paywalls or CAPTCHAs, or collect personal data.
- Be polite to websites: keep rate limits, retries with backoff and sensible defaults.
- Never commit secrets (API tokens, `.env` files, cookies). CI scans for common token formats.

## Development setup

```bash
npm install -g apify-cli
cd actors/<actor-name>
npm install
npm run lint && npm run format:check && npm test
apify run          # runs the Actor locally with storage/key_value_stores/default/INPUT.json
```

## Pull requests

1. Fork the repo and create a branch: `feat/<short-name>` or `fix/<short-name>`.
2. Keep changes focused; update the Actor's `README.md`, schemas and `CHANGELOG.md` when behavior changes.
3. Use [Conventional Commits](https://www.conventionalcommits.org/) (e.g. `feat(career-site-jobs-scraper): add Workable support`).
4. Make sure CI is green and describe how you tested the change.

## Reporting bugs / requesting features

Use the issue templates. For a broken scraper, include the input you used and (if possible) a link to the Apify run.
