# Pay-per-event pricing proposal (set in Apify Console → Publication → Monetization)

| Event name                      | Title         | Description                                                     | FREE     | BRONZE   | SILVER   | GOLD     | Primary |
| ------------------------------- | ------------- | --------------------------------------------------------------- | -------- | -------- | -------- | -------- | ------- |
| `listing`                       | Listing saved | Charged for each motivated-seller listing saved to the dataset. | $0.0030  | $0.0030  | $0.0025  | $0.0020  | yes     |
| `apify-actor-start` (synthetic) | Actor start   | Charged once per run start.                                     | $0.00005 | $0.00005 | $0.00005 | $0.00005 | no      |

- = **$3.00 per 1,000 matched listings** (FREE/BRONZE). Charging is done explicitly with `Actor.pushData(record, 'listing')`. Remove the synthetic `apify-default-dataset-item` event.
- Users pay **only for matches**. Scanning is free for them, and roughly 15–20% of a market's listings match at the default score of 25 (live tests: Indianapolis 850/4,801, Dallas 1,020/5,423, Cleveland 279/2,116). A full city scan therefore costs a user about $0.85–$3.
- Platform cost (absorbed by the developer): about 1 request per 200 scanned listings, no browser. Local runs scan ~4,800 listings in ~30–37 s. Platform figures are in `docs/tests/motivated-seller-listings-scraper-TEST_REPORT.md`.
- Competitor reference (Apify Store API, 2026-12-10, FREE-tier price per result): general Realtor.com scrapers epctex/realtor-scraper $0.001 + $0.01/query (116 users/30d), memo23/realtor-search-cheerio $0.0015 (93), solidcode/realtorcom-scraper $0.00096 (37); Zillow leaders maxcopell/zillow-scraper $0.0023 (699), maxcopell/zillow-detail-scraper $0.0036 (1,235). Motivated/distressed niche: unrivaled_fortress/redfin-zillow-price-drop-motivated-sellers $0.0035, automation_studio/*-motivated-seller-scraper $0.005, swerve/motivated-seller-leads $0.005, data_api/price-reduced-property-scraper-cheap $0.007, epicscrapers/distressed-property-leads-scraper $0.012 (all 0–16 users/30d).
- Rationale: priced above raw-listing scrapers ($0.001–0.0015), because every record is pre-filtered and scored. Priced below most niche "motivated seller" Actors ($0.005+), to win users in a niche where nobody has traction yet.
- Suggested minimum max-total-charge (`minimalMaxTotalChargeUsd`): $0.05.
