# Product Metrics: TokenAudit by Meterline

## North Star Metric

**Qualified High-Savings Leads per Week (QHL/wk):** the count of unique work-email submissions each week from teams whose audit finds **over $1,000/month in potential savings** (or who directly request a Meterline architecture call).

**Why this metric instead of DAU:** TokenAudit is an episodic calculator, not a daily habit app. Engineering leads check their LLM bill once a quarter or right after an invoice jump, not every morning. Chasing Daily Active Users would push the product toward noisy retention gimmicks instead of trustworthy math and easy sharing. QHL/wk tracks both real user value (savings engineers believe) and real pipeline for Meterline.

## Three Input Metrics

1. **Audit Completion Rate (`Completed Audits / Unique Calculator Visitors`):** Shows whether people get past the main hurdle of turning rough usage into structured numbers. Driven by plain-English intake accuracy, example prompts, and CSV upload. Target: **at least 35%**.
2. **Post-Results Email Rate (`Email Submissions / Completed Audits`):** Measures whether engineers trust the breakdown. Because email is only requested after the full results load, visitors only enter their address if the waterfall math and model trade-offs hold up. Target: **at least 22%** overall and **at least 35%** on audits over `$1,000/month`.
3. **Share Multiplier (`New Visitors via /r/:id / Completed Audits`):** Measures the organic referral loop. Each shared report link renders a dynamic PNG savings card in Slack, X, and LinkedIn, bringing peers in at `$0` ad spend. Target: **at least 0.20** (1 new visitor per 5 audits).

## Day-1 Event Tracking

Start with 6 lightweight events in PostHog or Plausible (no raw prompt text or personal data logged):
1. `intake_started` (`mode: "ai" | "manual" | "csv"`)
2. `intake_succeeded` / `intake_fallback_triggered` (`reason: "timeout" | "schema" | "cap" | "rate_limit"`)
3. `audit_calculated` (`line_count`, `savings_tier`, `current_spend_bucket`)
4. `share_link_created`
5. `shared_report_viewed` (on `/r/:id`)
6. `lead_submitted` (`capture_type: "save_report" | "book_call" | "price_alert"`)

## Numbers That Would Make Us Pivot

- **Post-results email capture stays under 8% on >$1,000/month audits after 200 completed runs:** That signals engineers do not trust static benchmark tables enough to save the report or book a call. We would shift focus to **live prompt spot-checks**, running 3 real customer prompts side by side on their current model and the recommended cheaper model so they can verify output quality themselves.
- **`intake_fallback_triggered` climbs above 10% of AI intake calls:** Fix the prompt, timeout, or model choice before pushing more traffic to the site.
