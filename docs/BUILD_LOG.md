# Build Log

A dated log of what was explored, decided and built in this project.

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
