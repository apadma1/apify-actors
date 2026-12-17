## Career Site Jobs Scraper for Workday, Greenhouse, Lever, Ashby, SmartRecruiters & Workable

**Scrape every open job from any company's career site in one run.** Paste one or more career-site URLs from **Workday**, **Greenhouse**, **Lever**, **Ashby**, **SmartRecruiters** or **Workable**, or even a company's own careers page, and get clean, normalized job postings. Each row includes the title, department, location, remote/hybrid/onsite status, employment type, posted date, **salary range** (when the employer publishes one) and the full job description.

There's no login, cookies or browser involved. The Actor reads the public job-board feeds that power these career pages, then converts everything into **one consistent schema**, so a Workday job and an Ashby job look the same in your spreadsheet, database or AI pipeline.

### ✨ Why use this career site jobs scraper?

- 🏢 **6 applicant tracking systems (ATS) in one Actor.** You don't need a separate scraper per platform, and the output format stays the same across all of them.
- 🔍 **ATS auto-detection.** Paste a company's own careers page (for example `https://www.figma.com/careers/` or `https://linear.app/careers`), and the Actor finds the embedded job board for you.
- 💰 **Salary data where available.** You get the minimum, maximum, currency, interval and the original salary text.
- 🧹 **Normalized output.** You get identical field names, ISO 8601 dates, a remote flag and a list of locations.
- 🎯 **Built-in filters.** Filter by title keywords, excluded keywords, location, remote-only and "posted within N days".
- 🔔 **Monitor mode.** With _Only new jobs_ enabled, scheduled runs return only postings that are new since the previous run.
- 🛡️ **Built for reliability.** It retries with backoff (including `Retry-After`), applies a polite per-site rate limit, supports optional Apify Proxy, isolates errors per site and writes a per-site **RUN_SUMMARY**.
- 🤖 **Ready for automation and AI agents.** Input and output are fully described by schemas, and the Actor works from the Apify API, the SDKs, schedules, webhooks and MCP clients.

### 🎯 Use cases

| Use case                        | How teams use the data                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Recruiting & staffing**       | Track which target companies open new roles and in which departments, without visiting each career page.                        |
| **Lead generation / B2B sales** | Hiring is a buying signal. A company opening several data-engineering roles may need data tools. Send new postings to your CRM. |
| **Market & labor research**     | Compare hiring volume, remote share, locations and published pay ranges across a set of companies.                              |
| **Job alerts for job seekers**  | Watch a list of companies and get only new postings that match keywords like "engineer" or "Remote".                            |
| **Job boards & aggregators**    | Fill a niche job board from employers' own ATS feeds.                                                                           |
| **AI agents & LLMs**            | Plain-text descriptions and structured fields are ready for summarization, matching or enrichment.                              |

### 🧩 Supported ATS platforms

| ATS                      | Example input                                                                                          | Job description                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------- |
| **Workday**              | `https://salesforce.wd12.myworkdayjobs.com/External_Career_Site` (a locale such as `/en-US/` is fine)  | 1 extra request per job           |
| **Greenhouse**           | `https://boards.greenhouse.io/airbnb`, `https://job-boards.greenhouse.io/vercel` (EU boards supported) | Included in the list response     |
| **Lever**                | `https://jobs.lever.co/palantir` (EU: `jobs.eu.lever.co`)                                              | Included in the list response     |
| **Ashby**                | `https://jobs.ashbyhq.com/openai`                                                                      | Included in the list response     |
| **SmartRecruiters**      | `https://careers.smartrecruiters.com/Ubisoft2` (the identifier is case-sensitive)                      | 1 extra request per job           |
| **Workable**             | `https://apply.workable.com/huggingface`                                                               | Included in the list response     |
| **Company careers page** | `https://www.figma.com/careers/`                                                                       | The ATS is detected automatically |
| **Shorthand**            | `greenhouse:airbnb`, `lever:palantir`, `workday:salesforce.wd12/External_Career_Site`                  | n/a                               |

If a page doesn't use one of the supported systems (for example iCIMS, Taleo or Oracle), it's skipped with a clear warning in the run log and in `RUN_SUMMARY`. The other sites in the run still finish.

### 🚀 How to scrape company career sites (step by step)

1. Open the Actor and click **Try for free** (or **Start**).
2. In **Career site URLs**, add one or more career-site or job-board URLs, one per line.
3. Optionally add **Title keywords**, **locations**, **Remote jobs only** or **Posted within (days)**.
4. Set **Max jobs per career site** to keep results and costs predictable (default 200; 0 = no limit).
5. Click **Start**.
6. Download the results as **JSON, CSV, Excel, XML or HTML**, or fetch them through the API.

### 📥 Input

| Field                    | Type    | Default         | Description                                                                                                                        |
| ------------------------ | ------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `careerSiteUrls`         | array   | _required_      | Career-site URLs, job-board URLs or `ats:slug` shorthands.                                                                         |
| `keywords`               | array   | `[]`            | Keep jobs whose title, department or team contains any of these words. On Workday they're also sent as the site's own search.      |
| `excludeKeywords`        | array   | `[]`            | Drop jobs whose title contains any of these words.                                                                                 |
| `locations`              | array   | `[]`            | Keep jobs whose location, country or workplace type contains any of these strings.                                                 |
| `remoteOnly`             | boolean | `false`         | Keep only jobs whose workplace is remote. Hybrid and on-site jobs are excluded, even if the ATS also sets a remote flag.           |
| `postedWithinDays`       | integer | `0`             | Keep jobs posted in the last N days. 0 turns the filter off.                                                                       |
| `maxJobsPerCompany`      | integer | `200`           | Maximum jobs per career site. 0 = no limit. On Workday and SmartRecruiters this also stops the extra per-job description requests. |
| `maxTotalJobs`           | integer | `0`             | Maximum jobs for the whole run. 0 = no limit.                                                                                      |
| `includeDescription`     | boolean | `true`          | Add the full plain-text description.                                                                                               |
| `includeDescriptionHtml` | boolean | `false`         | Also add the original HTML in `descriptionHtml`.                                                                                   |
| `onlyNewJobs`            | boolean | `false`         | **Monitor mode**: return only jobs not seen in earlier runs.                                                                       |
| `monitorId`              | string  | `""`            | Optional name for separate "already seen" lists (per schedule or client).                                                          |
| `maxConcurrency`         | integer | `5`             | Maximum parallel requests (1–20).                                                                                                  |
| `maxRequestsPerMinute`   | integer | `120`           | Polite per-site rate limit.                                                                                                        |
| `proxyConfiguration`     | object  | Apify Proxy off | Usually not needed. Enable it if a site rate-limits runs.                                                                          |

#### Input example

```json
{
    "careerSiteUrls": [
        "https://boards.greenhouse.io/airbnb",
        "https://jobs.ashbyhq.com/openai",
        "https://salesforce.wd12.myworkdayjobs.com/External_Career_Site"
    ],
    "keywords": ["engineer"],
    "excludeKeywords": ["manager"],
    "locations": ["San Francisco", "Remote"],
    "postedWithinDays": 30,
    "maxJobsPerCompany": 200,
    "includeDescription": true,
    "onlyNewJobs": false
}
```

### 📤 Output

Each dataset item is one job posting, with the same fields for every ATS. Fields that an ATS doesn't publish are `null`.

#### Output example

This is a real result from a test run (Ashby / OpenAI). The description is shortened here.

```json
{
    "ats": "ashby",
    "company": "openai",
    "companySlug": "openai",
    "jobId": "8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3",
    "requisitionId": null,
    "title": "Technical Program Manager, Compute Infrastructure",
    "department": "Technical Program Management",
    "team": "Technical Program Management",
    "location": "San Francisco",
    "locations": ["San Francisco"],
    "country": "United States",
    "workplaceType": "hybrid",
    "isRemote": true,
    "employmentType": "Full-time",
    "postedAt": "2026-11-05T02:20:02.702Z",
    "postedAtIsApproximate": false,
    "updatedAt": null,
    "salaryMin": 207000,
    "salaryMax": 285000,
    "salaryCurrency": "USD",
    "salaryInterval": "year",
    "salaryText": "$207K – $285K • Offers Equity",
    "jobUrl": "https://jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3",
    "applyUrl": "https://jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application",
    "description": "ABOUT THE TEAM\n\nThe Compute Infrastructure team runs the GPU fleet and large-scale compute clusters that serve the models backing ChatGPT and the API…",
    "descriptionHtml": null,
    "sourceUrl": "https://jobs.ashbyhq.com/openai",
    "scrapedAt": "2026-12-09T17:19:00.531Z"
}
```

#### Output fields

| Field                                                                      | Description                                                                                                                                                       |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ats`                                                                      | Source system: `workday`, `greenhouse`, `lever`, `ashby`, `smartrecruiters` or `workable`.                                                                        |
| `company`, `companySlug`                                                   | Company name and the board identifier. Lever and Ashby feeds don't include a display name, so the slug is used.                                                   |
| `jobId`, `requisitionId`                                                   | Job ID and requisition number, when available.                                                                                                                    |
| `title`                                                                    | Job title.                                                                                                                                                        |
| `department`, `team`                                                       | Department and team.                                                                                                                                              |
| `location`, `locations`                                                    | Primary location and all listed locations.                                                                                                                        |
| `country`                                                                  | Country (ISO code or name, depending on the ATS).                                                                                                                 |
| `workplaceType`, `isRemote`                                                | `remote`, `hybrid` or `onsite`, plus the ATS remote flag. That flag can be true for hybrid roles. **Remote jobs only** follows the workplace type when it is set. |
| `employmentType`                                                           | For example Full-time or Part-time.                                                                                                                               |
| `postedAt`, `postedAtIsApproximate`                                        | ISO 8601 posting date. The flag is `true` when only a relative Workday date ("Posted 3 Days Ago") was available.                                                  |
| `updatedAt`                                                                | Last-updated date (Greenhouse).                                                                                                                                   |
| `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryInterval`, `salaryText` | Salary range, when published.                                                                                                                                     |
| `jobUrl`, `applyUrl`                                                       | Public job page and application link.                                                                                                                             |
| `description`, `descriptionHtml`                                           | Full description as plain text, and optionally as HTML.                                                                                                           |
| `sourceUrl`, `scrapedAt`                                                   | The input URL that produced the job, and the scrape timestamp.                                                                                                    |
| `isNew`                                                                    | Added only in monitor mode.                                                                                                                                       |

A per-site **RUN_SUMMARY** (status, job counts, skipped already-seen jobs, errors) is saved in the run's key-value store.

### 🔔 Monitor mode: get only new jobs

Turn on **Only new jobs** and schedule the Actor (for example daily). The Actor keeps a list of jobs it has already returned in a named key-value store in your account and **outputs only postings that were not returned before**. Your caps still apply. The first run returns the current jobs up to those caps and remembers them. Later runs skip jobs already returned, and skipped jobs do not count against the cap, so the run keeps going until it fills the cap with jobs it has not returned yet or reaches the end of the board. Use **Monitor ID** to keep separate lists for different schedules or clients.

### 💵 Pricing

This Actor is designed for **pay-per-event** pricing. You pay per **job saved** to the dataset, and failed or skipped sites produce no jobs.

| Plan tier     | Price per job | Price per 1,000 jobs |
| ------------- | ------------- | -------------------- |
| Free / Bronze | $0.0015       | **$1.50**            |
| Silver        | $0.0012       | **$1.20**            |
| Gold          | $0.0010       | **$1.00**            |

In monitor mode, already-seen jobs aren't saved, so you aren't charged for them. If you set a **maximum cost per run**, the Actor stops cleanly when it reaches that limit. Check the **Pricing** tab on this page for the pricing currently in effect.

### 🔌 Integrations

Everything on the Apify platform works with this Actor:

- **API & SDKs**: run it and fetch results with the [Apify API](https://docs.apify.com/api/v2), the [JavaScript](https://docs.apify.com/sdk/js/) or [Python](https://docs.apify.com/sdk/python/) clients, and export as JSON, CSV, Excel, XML or HTML.
- **Schedules**: run it hourly, daily or weekly.
- **Webhooks**: get notified when a run finishes or fails, and trigger your own workflows.
- **Zapier & Make**: connect job data to CRMs, Slack, email and thousands of other apps.
- **Google Sheets**: export results or send them to a spreadsheet through an integration.
- **AI agents / MCP**: use the Actor through the [Apify MCP server](https://mcp.apify.com).

### 💡 Tips

- **Large Workday boards:** Workday pages 20 jobs at a time and limits deep paging. Add **Title keywords**. They're sent as Workday's own search, which is faster and avoids the limit.
- **Faster, cheaper runs:** turn off _Include full job description_. For Workday and SmartRecruiters this removes one extra request per job.
- **Proxy:** usually unnecessary. If a site returns HTTP 429, lower _Max requests per minute_ or enable Apify Proxy.

### ❓ FAQ

**Is it legal to scrape public job postings?**
Job postings are public information that employers publish so candidates can find them. This Actor only reads those public job-board feeds and doesn't collect personal data about individuals. You're responsible for how you use the data. Follow each site's terms and applicable laws, for example on republishing full descriptions.

**Which data can I extract?**
Job title, company, department, team, locations, country, workplace type, employment type, posting date, salary range (when published), the job and apply links, and the full description.

**Does it need a login or cookies?**
No. All supported job-board feeds are public.

**Why is the company name sometimes a slug (for example `openai`)?**
Lever and Ashby feeds don't include a display name, so the board slug is used instead.

**Why are some Workday dates approximate?**
Workday listings only say things like "Posted 3 Days Ago". With descriptions enabled, the exact date is read from the job details. Otherwise `postedAtIsApproximate` is `true`.

**A careers page wasn't detected. What now?**
It may use an ATS that isn't supported yet. Paste the job-board URL directly, or open an issue and request the ATS.

**What happens if one site fails?**
The run continues with the other sites. The failure is recorded with its error message in `RUN_SUMMARY`, and the run only fails if _no_ site could be scraped.

### 🛠️ Support

Found a bug or want a new ATS or field? Open an issue on GitHub: **[github.com/apadma1/apify-actors/issues](https://github.com/apadma1/apify-actors/issues)**. Include the run link and the input you used if you can. You can also use the **Issues** tab on this page.
