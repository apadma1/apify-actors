# Pay-per-event pricing proposal (set in Apify Console → Publication → Monetization)

| Event name                      | Title       | Description                                        | FREE     | BRONZE   | SILVER   | GOLD     | Primary |
| ------------------------------- | ----------- | -------------------------------------------------- | -------- | -------- | -------- | -------- | ------- |
| `job`                           | Job saved   | Charged for each job posting saved to the dataset. | $0.0015  | $0.0015  | $0.0012  | $0.0010  | yes     |
| `apify-actor-start` (synthetic) | Actor start | Charged once per run start.                        | $0.00005 | $0.00005 | $0.00005 | $0.00005 | no      |

- Remove the synthetic `apify-default-dataset-item` event (charging is done explicitly with `Actor.pushData(job, 'job')`).
- Platform costs: **absorbed by the developer** (better quality score). Measured locally: 120 Workday jobs without descriptions ≈ 9 s at 256 MB ≈ 0.0006 CU (≈ $0.0001); with descriptions the Actor makes ~1 extra request per Workday/SmartRecruiters job, ≈ $0.01 per 1,000 jobs. Margin at $1.50/1k: ≈ $1.19 net per 1,000 paid jobs after the 20% commission.
- Competitor reference (Apify Store, Dec 9 2026, price per job on FREE tier): fantastic-jobs/career-site-job-listing-api $0.012, factpipe/ats-jobs-feed $0.005, jobo.world/* $0.004, fantastic-jobs/workday-jobs-api $0.002, bovi/greenhouse-lever-ashby-job-scraper $0.0015, lergassy/*-jobs-scraper $0.0010–0.0016.
- Suggested minimum max-total-charge (`minimalMaxTotalChargeUsd`): $0.01.
