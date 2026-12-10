## Motivated Seller Listings Scraper – find As-Is, Fixer Upper & Price-Cut Homes

Find **motivated-seller homes for sale** in any US city, ZIP code or state. The Actor scans every for-sale listing on Realtor.com and returns only the ones with motivation signals, each with a **0–100 motivation score that explains itself**. Signals include distress keywords like _as-is_, _fixer upper_, _investor special_, _cash only_, _handyman special_, _estate sale_ and _motivated seller_, plus **price cuts** and **long days on market**.

You pay only for listings that match. Scanning thousands of listings costs you nothing extra.

### ✨ Why use this motivated seller scraper?

- 🎯 **Pre-filtered leads, not raw listings.** A typical city has 2,000–5,000 listings, and about 15–20% show motivation signals. You only get (and pay for) those.
- 🧮 **Explainable motivation score.** Every record says why it scored what it did, e.g. `Keyword "as-is" (+15)`, `Price cut 16.8% ($20,000) (+22)`, `135 days on market (+16)`.
- 📉 **Price-cut data.** Size and % of the latest price cut, its date, and the price before the cut.
- 🔔 **Monitor mode.** Schedule it daily and get only **new listings and new price drops** since the last run.
- 📇 **Listing agent contact.** Agent name, phone, email, brokerage and office phone, as shown on the public listing.
- 🖼️ **Photos and full remarks.** Up to 50 high-res photo URLs, plus the listing description.
- ⚡ **Fast and reliable.** About 1 second per 200 listings. A full Indianapolis scan (4,800 listings) took ~37 s. No login, no browser, and usually no proxy.

### 🎯 Use cases

- **Wholesalers:** build daily lists of as-is / fixer-upper / cash-only properties to send offers on.
- **Fix-and-flip investors:** find stale, price-reduced homes below the area median.
- **Buy-and-hold / BRRRR investors:** spot tenant-occupied and investor-special listings.
- **Agents and acquisition teams:** find listings whose sellers may accept creative offers.
- **Analysts:** track price-cut activity and days on market by ZIP code over time.

### 🧮 How the motivation score works

| Component      | Max points | What earns points                                                                                                                                                      |
| -------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keywords       | 45         | 21 built-in phrase groups in the listing remarks: as-is, fixer upper, investor special, cash only, motivated seller, must sell, probate, needs work, bring all offers… |
| Price cut      | 25         | Latest cut: 2% → 6 pts, 5% → 10, 10% → 15, 15% → 19, 20%+ → 22; +3 if it was in the last 14 days                                                                       |
| Days on market | 20         | 30+ → 4, 60+ → 8, 90+ → 12, 120+ → 16, 180+ → 20                                                                                                                       |
| Flags          | 10         | Foreclosure flag (+10), "investment opportunity" tag (+5)                                                                                                              |

Levels: **hot** 60+, **warm** 35–59, **mild** 1–34. The default minimum score of 25 means at least one strong keyword, or a real price cut on a listing that has been sitting a while.

### 🚀 How to find motivated sellers (step by step)

1. Click **Try for free** and enter one or more locations, e.g. `Indianapolis, IN`, `46201` or `Texas`.
2. Optionally set a price range, property types, minimum days on market or minimum price cut.
3. Click **Start**. Results appear in the **Motivated sellers** table within a minute.
4. Download as CSV, Excel or JSON, or connect it to Google Sheets, Zapier, Make or your CRM.
5. For a daily lead feed, turn on **Monitor mode** and add a schedule.

### 📥 Input

| Field                          | Type    | Default                | Description                                                                          |
| ------------------------------ | ------- | ---------------------- | ------------------------------------------------------------------------------------ |
| `locations`                    | array   | `["Indianapolis, IN"]` | ZIP codes, `City, ST` or states, one per line                                        |
| `minMotivationScore`           | integer | 25                     | Only return listings scoring at least this (0–100)                                   |
| `keywords`                     | array   | `[]`                   | Your own extra phrases (+10 each), e.g. `owner finance`, `land contract`             |
| `requireKeywordMatch`          | boolean | false                  | Only listings whose remarks match a built-in or custom keyword                       |
| `excludeKeywords`              | array   | `[]`                   | Drop listings mentioning e.g. `55+`, `auction`                                       |
| `minDaysOnMarket`              | integer | 0                      | Minimum days on market                                                               |
| `onlyPriceReduced`             | boolean | false                  | Only listings with a price cut                                                       |
| `minPriceCutPercent`           | integer | 0                      | Minimum latest price cut, in %                                                       |
| `minPriceCutAmount`            | integer | 0                      | Minimum latest price cut, in USD                                                     |
| `minPrice` / `maxPrice`        | integer | 0                      | List price range (0 = no limit)                                                      |
| `minBeds`                      | integer | 0                      | Minimum bedrooms                                                                     |
| `propertyTypes`                | array   | all                    | `single_family`, `multi_family`, `condos`, `townhomes`, `mobile`, `farm`, `land`     |
| `includePending`               | boolean | false                  | Include listings already under contract                                              |
| `onlyNewOrPriceCut`            | boolean | false                  | Monitor mode: only new listings and new price cuts since the last run                |
| `monitorId`                    | string  | ""                     | Keeps several monitors apart                                                         |
| `maxResultsPerLocation`        | integer | 500                    | Cap on saved listings per location (0 = unlimited)                                   |
| `maxTotalResults`              | integer | 0                      | Cap across all locations (0 = unlimited)                                             |
| `maxListingsToScanPerLocation` | integer | 10000                  | How many listings to check per location, cheapest first (free; Realtor.com max ~10k) |
| `maxPhotos`                    | integer | 10                     | Photo URLs per listing (0–50)                                                        |
| `includeDescription`           | boolean | true                   | Include the full listing remarks                                                     |
| `maxRequestsPerMinute`         | integer | 60                     | Rate limit (each request returns up to 200 listings)                                 |
| `proxyConfiguration`           | object  | none                   | Usually not needed; if blocked, the Actor switches to Apify Proxy automatically      |

#### Input example

```json
{
    "locations": ["Dallas, TX", "Cleveland, OH"],
    "requireKeywordMatch": true,
    "minPriceCutPercent": 3,
    "propertyTypes": ["single_family", "multi_family"],
    "maxPrice": 400000,
    "maxResultsPerLocation": 15
}
```

### 📤 Output

Each listing is one flat record. The **Motivated sellers** table shows photo, score, address, price, cut, DOM, keywords and agent. **Score & price cuts** explains each score, **Agent contacts** is ready for outreach, and **Full details** has every field.

#### Output example

(Real record from a test run. Agent contact details are redacted in this example.)

```json
{
    "motivationScore": 81,
    "motivationLevel": "hot",
    "address": "2594 Saint Paul St",
    "city": "Indianapolis",
    "state": "IN",
    "zip": "46203",
    "listPrice": 99000,
    "priceBeforeLastCut": 119000,
    "priceReducedAmount": 20000,
    "priceCutPercent": 16.8,
    "lastPriceChangeAmount": -20000,
    "lastPriceChangeDate": "2026-12-10T14:14:51.947Z",
    "isPriceReduced": true,
    "daysOnMarket": 135,
    "listDate": "2026-07-28T16:55:41.000000Z",
    "matchedKeywords": ["as-is", "investor special", "investor opportunity"],
    "motivationSignals": [
        "Keyword \"as-is\" (+15)",
        "Keyword \"investor special\" (+15)",
        "Keyword \"investor opportunity\" (+8)",
        "Price cut 16.8% ($20,000), last change 0d ago (+22)",
        "135 days on market (+16)",
        "Tagged \"investment opportunity\" (+5)"
    ],
    "scoreBreakdown": {
        "keywords": 38,
        "priceCut": 22,
        "daysOnMarket": 16,
        "flags": 5
    },
    "beds": 3,
    "baths": 1,
    "bathsFull": 1,
    "bathsHalf": null,
    "sqft": 1102,
    "lotSqft": 6970,
    "yearBuilt": 1958,
    "pricePerSqft": 90,
    "estimatedValue": 119400,
    "propertyType": "single_family",
    "status": "for_sale",
    "isPending": false,
    "isForeclosure": false,
    "county": "Marion",
    "latitude": 39.730243,
    "longitude": -86.122761,
    "url": "https://www.realtor.com/realestateandhomes-detail/2594-Saint-Paul-St_Indianapolis_IN_46203_M38710-52679",
    "agentName": "Amanda Bick",
    "agentPhone": "(317) 828-XXXX",
    "agentEmail": "redacted@kw.com",
    "brokerName": "Keller Williams Indy Metro Ne",
    "officePhone": "(317) 564-7100",
    "mlsSource": "ININ",
    "primaryPhoto": "https://ap.rdcpix.com/5087c22093d6b0de65bf90415e338e04l-m279366657od-w1024_h768.jpg",
    "photos": [
        "https://ap.rdcpix.com/5087c22093d6b0de65bf90415e338e04l-m279366657od-w1024_h768.jpg",
        "https://ap.rdcpix.com/5087c22093d6b0de65bf90415e338e04l-m3658444718od-w1024_h768.jpg"
    ],
    "description": "Investor special with plenty of upside! This 3-bedroom, 1-bath ranch offers 1,102 square feet and is ready for its next chapter. Featuring two living areas-incl…",
    "tags": [
        "fireplace",
        "hardwood_floors",
        "single_story",
        "rental_property",
        "farm",
        "ranch",
        "investment_opportunity",
        "spacious_family_room",
        "family_room"
    ],
    "propertyId": "3871052679",
    "listingId": "2998965530",
    "source": "realtor.com",
    "searchLocation": "Indianapolis, IN",
    "changeType": null,
    "previousPrice": null,
    "trackedPriceHistory": [],
    "scrapedAt": "2026-12-10T17:23:55.977Z"
}
```

#### Output fields

| Field                                                                | Description                                                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `motivationScore`, `motivationLevel`                                 | 0–100 score and hot / warm / mild                                                  |
| `matchedKeywords`, `motivationSignals`, `scoreBreakdown`             | Which phrases matched, and exactly how many points each signal added               |
| `listPrice`, `priceBeforeLastCut`                                    | Current price and the price before the latest cut                                  |
| `priceReducedAmount`, `priceCutPercent`                              | Size of the latest price cut in USD and %                                          |
| `lastPriceChangeAmount`, `lastPriceChangeDate`                       | Latest price change (negative = cut) and when it happened                          |
| `daysOnMarket`, `listDate`                                           | Days listed (relists use the earlier price-change date when known)                 |
| `address`, `city`, `state`, `zip`, `county`, `latitude`, `longitude` | Location                                                                           |
| `beds`, `baths`, `sqft`, `lotSqft`, `yearBuilt`, `propertyType`      | Property facts                                                                     |
| `pricePerSqft`, `estimatedValue`                                     | Price per sq ft and Realtor.com's value estimate                                   |
| `agentName`, `agentPhone`, `agentEmail`, `brokerName`, `officePhone` | Listing agent and brokerage (public listing info)                                  |
| `primaryPhoto`, `photos`, `description`, `tags`                      | Media, remarks and Realtor.com feature tags                                        |
| `url`, `propertyId`, `listingId`, `mlsSource`                        | Links and IDs                                                                      |
| `changeType`, `previousPrice`, `trackedPriceHistory`                 | Monitor mode: `new` / `price_cut`, the previous price, and prices seen across runs |

A `RUN_SUMMARY` record in the key-value store lists, per location, how many listings were available, scanned, saved and rejected (and why).

### 🔔 Monitor mode: only new listings and new price drops

Turn on `onlyNewOrPriceCut` and schedule the Actor (e.g. every morning). The first run saves matching listings up to your caps and remembers only those. Listings that don't match your filters, and listings past a cap, are not marked as seen, so a later run can still return them once they match or once there is room under the cap. Hitting the total cap still remembers the listings that were saved. After a listing has been returned, later runs include it only when its **price dropped** (`changeType: "price_cut"`, with `previousPrice`). Use `monitorId` to run several independent monitors.

### 💵 Pricing

Pay per event: you're charged only for **listings saved to the dataset**, never for the thousands scanned. See the **Pricing** tab for the current per-listing price on your plan. Scanning a whole city usually yields a few hundred matches. In our tests, Indianapolis gave 850 matches at the default score.

### 🔌 Integrations

Export to CSV, Excel, JSON or XML, or send results to Google Sheets, Airtable, HubSpot, Slack, Zapier, Make or n8n using [Apify integrations](https://apify.com/integrations). You can also call it from code with the [Apify API](https://docs.apify.com/api/v2) or the Apify MCP server for AI agents.

### 💡 Tips

- Start with one city at the default score, then tighten `minMotivationScore` (e.g. 40 for warm/hot only).
- `requireKeywordMatch` plus `maxPrice` is a quick wholesaler list: distress language, under your price cap.
- Add `excludeKeywords` such as `55+`, `auction` or `new construction` to remove noise.
- Big states have 30,000+ listings, and Realtor.com returns at most ~10,000 per search. Use cities or ZIP codes for full coverage.

### ❓ FAQ

**Where does the data come from?** From Realtor.com's public for-sale search, the same data anyone sees on the website without logging in.

**Is it legal?** The Actor only collects publicly available listing data. You are responsible for how you use it, including the [TCPA](https://www.fcc.gov/general/telemarketing-and-robocalls), CAN-SPAM and Do-Not-Call rules when contacting agents, and the source website's terms. If you're unsure, ask a lawyer.

**Why does a listing show a high score but look normal?** Check `motivationSignals`. It lists each matched phrase and point value, so you can see exactly what triggered the score.

**Is the price cut the total reduction?** It's the most recent cut, as reported by Realtor.com. In monitor mode the Actor also records every price it sees in `trackedPriceHistory`.

**Why is days on market missing for some listings?** Some MLSs (e.g. parts of Ohio) don't publish a list date. Those listings can still score on keywords and price cuts.

**Does it cover Zillow or Redfin?** Not currently. Zillow blocks automated access heavily, so results would be unreliable. Realtor.com covers MLS listings nationwide.

### 🛠️ Support

Found a bug or want a feature? Open an issue on [GitHub](https://github.com/apadma1/apify-actors/issues) or use the **Issues** tab on this Actor. Feedback on the scoring weights is very welcome.
