# Career Site Jobs Scraper – Workday, Greenhouse, Lever, Ashby, SmartRecruiters & Workable

**Scrape every open job from any company's career site in one run.** Paste careers URLs from **Workday** (\`*.myworkdayjobs.com\`), **Greenhouse**, **Lever**, **Ashby**, **SmartRecruiters** or **Workable** – or just a company's own careers page – and get clean, normalized job postings: title, department, location, remote/hybrid/onsite, employment type, posted date, **salary range** (when published) and the full job description.

No login, no cookies, no browser. The Actor reads the same public job-board feeds that power these career pages, so it is fast, cheap and reliable.

## What can it do?

- 🏢 **6 applicant tracking systems in one Actor** – one schema for Workday, Greenhouse, Lever, Ashby, SmartRecruiters and Workable.
- 🔍 **ATS auto-detection** – paste \`https://www.figma.com/careers/\` or \`https://linear.app/careers\` and the Actor finds the embedded job board for you.
- 💰 **Salary data** – min/max/currency/interval from Ashby, Lever and other boards that publish pay ranges.
- 🧹 **Normalized output** – same field names for every ATS, ISO dates, remote flag, location list. Ready for CSV, Excel, Google Sheets, your database or an LLM.
- 🎯 **Filters** – title keywords, excluded keywords, location, remote-only, posted within N days.
- 🔔 **Monitor mode** – schedule it daily with _Only new jobs_ and receive just the postings that appeared since the last run (you only pay for new jobs).
- 🛡️ **Production-grade** – retries with backoff, per-site rate limiting, optional Apify Proxy, per-site error isolation and a run summary.

## Who uses career-site job data?

| Use case                               | How                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Recruiting & staffing agencies**     | Track which target companies open new roles, every morning.                                    |
| **B2B sales (hiring = buying signal)** | A company hiring 5 data engineers likely needs data tooling – feed new postings into your CRM. |
| **Job boards & aggregators**           | Fill a niche job board directly from employers' own ATS feeds.                                 |
| **Labor-market & salary research**     | Compare pay ranges, remote share and hiring velocity across companies.                         |
| **Job seekers & career coaches**       | Get alerts for "engineer" + "Remote" roles at a watch-list of companies.                       |
| **AI agents**                          | Clean JSON that LLMs and MCP clients can consume directly.                                     |

## How to use it

1. Click **Try for free**.
2. Add one or more **Career site URLs** (examples below).
3. Optionally set keywords, locations, remote-only or a date filter.
4. Click **Start** and download results as JSON, CSV, Excel or via API.

### Supported URL formats

| ATS                  | Example input                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Workday              | \`https://salesforce.wd12.myworkdayjobs.com/External_Career_Site\` (locale like \`/en-US/\` is fine) |
| Greenhouse           | \`https://boards.greenhouse.io/airbnb\`, \`https://job-boards.greenhouse.io/vercel\`                 |
| Lever                | \`https://jobs.lever.co/palantir\` (EU: \`jobs.eu.lever.co\`)                                        |
| Ashby                | \`https://jobs.ashbyhq.com/openai\`                                                                  |
| SmartRecruiters      | \`https://careers.smartrecruiters.com/Ubisoft2\` (identifier is case-sensitive)                      |
| Workable             | \`https://apply.workable.com/huggingface\`                                                           |
| Company careers page | \`https://www.figma.com/careers/\` – ATS is detected automatically                                   |
| Shorthand            | \`greenhouse:airbnb\`, \`lever:palantir\`, \`workday:salesforce.wd12/External_Career_Site\`          |

## Input example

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

## Output example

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
    "description": "ABOUT THE TEAM\n\nThe Compute Infrastructure team runs the GPU fleet…",
    "descriptionHtml": null,
    "sourceUrl": "https://jobs.ashbyhq.com/openai",
    "scrapedAt": "2026-12-09T17:19:00.410Z"
}
```

Every record has the same fields regardless of the ATS; fields an ATS doesn't publish are \`null\`. A per-site **RUN_SUMMARY** (status, job counts, errors) is saved in the run's key-value store.

## Pricing

This Actor uses **pay-per-event** pricing – you pay only for jobs saved to the dataset, platform usage is included:

| Event               | Price                                                               |
| ------------------- | ------------------------------------------------------------------- |
| Job saved (\`job\`) | **$1.50 per 1,000 jobs** ($0.0015 each; lower on Silver/Gold plans) |
| Actor start         | $0.00005 per run                                                    |

Examples: 200 jobs from one company ≈ **$0.30**. A daily monitor of 50 companies in _Only new jobs_ mode typically costs a few cents per day, because already-seen jobs are free. Set _Maximum cost per run_ and the Actor stops cleanly at your budget.

## Tips

- **Big Workday boards:** Workday paginates 20 jobs at a time and caps deep paging. Use **Title keywords** – on Workday they're sent as the site's own search, which is faster and gets past the cap.
- **Faster runs:** turn off _Include full job description_ – Workday and SmartRecruiters then need just one request per 20–100 jobs.
- **Daily alerts:** enable _Only new jobs_, then create a **Schedule** and connect Slack, email, Zapier, Make or a webhook integration.
- **Proxy:** usually unnecessary. If a site returns HTTP 429, lower _Max requests per minute_ or enable Apify Proxy.

## FAQ

**Is it legal to scrape job postings?**
Job postings are public information that employers publish to be seen and distributed widely, and this Actor collects no personal data. Still, you are responsible for how you use the data – respect each site's terms and applicable laws (e.g. don't republish full descriptions where that's not allowed).

**Why is the company name sometimes a slug (e.g. \`openai\`)?**
Lever and Ashby feeds don't include the display name, so the board slug is used. Workday, Greenhouse, SmartRecruiters and Workable return the real name.

**Why are some Workday dates approximate?**
Workday listings only say "Posted 3 Days Ago". With descriptions enabled, the exact posting date is read from each job; otherwise \`postedAtIsApproximate\` is \`true\`.

**My company's careers page isn't detected.**
The page may load jobs from an ATS we don't support yet (e.g. iCIMS, Taleo, Oracle). Paste the job-board URL directly, or open an issue on the **Issues** tab – new ATSs are added based on requests.

**Can I call it from my code or an AI agent?**
Yes – via the Apify API, the JS/Python clients, or the Apify MCP server. Input and output are fully described by the Actor's schemas.

**Something broke.**
Please open an issue with the run link. Fixes for supported ATSs are prioritized.
