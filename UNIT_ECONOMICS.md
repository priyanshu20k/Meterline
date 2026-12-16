# Unit Economics: TokenAudit by Meterline

## Value of a Converted Customer

Meterline buys committed-use LLM API capacity in bulk, passes a 20% discount to customers, and operates a complexity-routing gateway.

**Assumptions for a typical converted customer (Seed to Series B SaaS):**
- **Monthly LLM spend before audit:** $12,000/month
- **Monthly spend routed through Meterline after optimization:** $6,000/month ($72,000/year GMV)
- **Meterline revenue and margin:** Meterline buys committed capacity ~32% below list, sells at 20% below list, and charges a routing gateway fee. That nets roughly **$1,500/month ($18,000 ACV)** at **80% gross margin**, or **$14,400/year in gross profit** per customer. (A pure 15% blended spread on $72k GMV yields a similar $10,800/year floor. The model below uses the **$18,000 ACV / $14,400 annual gross profit** baseline.)
- **Average retention:** 24 months (~35% early-stage annual logo churn, offset by ~115% net token volume expansion).
- **Estimated LTV:** `$14,400/year x 2 years = $28,800`.

## Acquisition Cost (CAC) by Channel

| Channel | Monthly Spend | Reports / Mo | Est. Blended CAC |
| :--- | :--- | :--- | :--- |
| **Organic Search / SEO** (provider pricing and calculator pages) | $600 (content and rate updates) | 400 | **~$375** |
| **Shared `/r/:id` Links + Blog Widget** | $150 (hosting and AI intake) | 250 | **~$150** |
| **Community Launches (Show HN, X, Newsletters)** | $1,000 (founder time amortized) | 350 | **~$715** |
| **Benchmark Reports + SE Follow-Up** | $2,500 (follow-up on >$1k/mo leads) | 150 | **~$1,650** |

**AI Intake Variable Cost:** Using `gemini-3.5-flash-lite` at ~$0.0005 per call (assuming 40% of visitors use plain-English intake), 1,000 reports cost **~$0.20** in API fees. Daily spend is hard-capped at `$2.50/day` (`$75/month`).

## Funnel Math to Profitability

For every **1,000 completed audits**:
- **25% enter email to save report:** 250 leads
- **20% of leads have >$1,000/month savings:** 50 qualified leads
- **24% of qualified leads book a call:** 12 calls booked (1.2% of all reports)
- **25% of calls close:** 3 paying customers (0.3% report-to-paid)

**Per-1,000-report check:**
- **Total cost to win 3 customers:** ~$2,000 marketing/hosting + ~$4,500 sales engineering time = **$6,500 total (~$2,167 CAC per customer)**.
- **Year-1 gross profit:** `3 x $14,400 = $43,200`. Payback is under **2 months**, and **LTV:CAC is 13.3:1**. Even if report-to-paid drops 3x to 0.1%, LTV:CAC stays above 4:1.

## Working Backwards from $1M ARR in 18 Months

At **$18,000 ACV**, hitting **$1,000,000 ARR** requires **56 active customers**, or roughly **64 gross wins** over 18 months (~12% logo churn over the period).

That works out to **~3.6 new customers/month on average** (ramping from 1/month in Month 1 to 7/month by Month 18):
- At **25% call-to-close**, Meterline needs **256 qualified calls** (~14/month).
- At **20% qualified-lead-to-call**, TokenAudit needs **1,280 high-savings leads** (~71/month).
- At **5% of completed audits** converting to high-savings leads (`25% email capture x 20% >$1k/mo savings`), TokenAudit needs **25,600 completed audits over 18 months** (~1,420/month, or ~47/day).

**Three things that must hold:**
1. **SEO plus shared `/r/:id` links hit 45+ reports/day** by Month 6.
2. **At least 20% of leads spend >$3k/month on LLMs**, which means targeting production engineering search queries instead of hobbyist traffic.
3. **Follow-up happens within 4 hours** with a draft Meterline routing config built from the user's TokenAudit inputs so call-to-close stays at or above 25%.
