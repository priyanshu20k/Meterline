# Go-To-Market Plan: TokenAudit by Meterline

## Target User

**Head of Engineering, VP of Engineering, or Founding CTO at a Seed to Series B B2B SaaS company (15 to 120 people)** that shipped AI features 6 to 18 months ago and now spends **$3,000 to $40,000/month** on OpenAI or Anthropic APIs. They do not have a dedicated ML infra team. The same product engineers who wired up GPT-4o or Claude Opus are now trying to protect gross margins.

## The Triggering Moment

It usually starts around the **3rd of the month**, when finance or the CEO posts the OpenAI or Anthropic invoice in `#eng-leadership` because AI costs jumped 38% month-over-month while revenue grew 12%, pulling gross margin below 75% right before a board meeting. That afternoon, the engineering lead searches Google, Hacker News, or X for `"how to cut OpenAI API bill"`, `"GPT-4o vs Gemini Flash cost calculator"`, or `"LLM prompt caching savings"`. They want clear numbers they can paste into a sprint ticket in ten minutes, not a 30-minute sales call.

## Where They Spend Time Online

- **Communities:** Hacker News (`Show HN`), `r/LocalLLaMA`, `r/SaaS`, Latent Space Discord (`#engineering` and `#inference`), Simon Willison's blog comments, and CTO Craft Slack.
- **Newsletters:** *TLDR AI*, *Latent Space*, *Pragmatic Engineer*, *Pointer.io*, and *ByteByteGo*.
- **X / Twitter:** Engineers and builders who regularly post about model routing and evals (Simon Willison, Swyx, Hamel Husain, Jason Liu, Eugene Yan, and devtools founders).

## First 100 Users in 30 Days ($0 Paid Spend)

1. **Week 1: Direct CTO Audits (Goal: 25 users).** Message 40 Seed and Series A CTOs in founder Slacks (YC alumni groups, IndieHackers, CTO Craft) with a direct offer: *"Drop your rough monthly LLM call volume into this free calculator I built. It shows where caching, 24-hour batching, and model switching save money without double-counting. Tell me where the math looks off."*
2. **Week 2: Show HN and Cost Teardown Post (Goal: 45 users).** Publish a short post titled *"Why most LLM cost calculators double-count savings (and a deterministic one we built)"* on Hacker News, Dev.to, and `r/MachineLearning`. Include two anonymized workload teardowns linking straight to live `/r/:id` TokenAudit reports.
3. **Week 3: Product Hunt and X Thread with OG Cards (Goal: 30+ users).** Launch on Product Hunt alongside a 6-post X thread comparing real OpenAI, Anthropic, Gemini, and Groq bills. Because each `/r/:id` link renders a custom PNG savings card (`"$28,400/yr potential savings"`), every engineer who drops their link into Slack or X brings new visitors at zero ad spend.

## One Channel Only Meterline Can Run

**Quarterly Invoice Benchmark Reports built from Meterline Gateway Data.** Once Meterline runs a routing gateway for paying teams, it sees real anonymized traffic patterns: actual prompt cache hit rates, p95 latency by provider, and real easy-vs-hard routing ratios by task. Publishing a quarterly *"State of Production LLM Spend"* report where readers click `"Compare your stack to the median Series A team"` inside TokenAudit relies on production data that a standalone calculator cannot copy.

## What Good Week-1 Numbers Look Like

- **300 to 500 unique visitors** from Show HN, X, and direct CTO outreach
- **120+ completed audits** (at least 30% visitor-to-audit completion)
- **25+ saved email reports** (~20% of completed audits)
- **8+ shared `/r/:id` links** driving referral visits
- **3 to 5 qualified Meterline call requests** from teams with over `$1,000/month` in savings
