# Landing Page Copy: TokenAudit by Meterline

## Hero Headline (9 words, limit: <=10 words)

**Find out what your LLM bill should actually cost.**

## Hero Subheadline (24 words, limit: <=25 words)

Describe your AI workloads in plain English or enter token volumes manually. Get a deterministic breakdown across six providers with zero double-counting and no login.

## Primary CTA Copy

**Calculate Cost Breakdown** *(Header button: **Audit Workload**)*

## Social Proof Block *(Mocked: clearly labeled as mocked for launch preview)*

> **Note:** Both benchmarks below are **mocked illustrative examples** for launch preview and are explicitly labeled as mocked in the UI (`src/components/MethodologyAndPricing.jsx`).

- **Series A B2B SaaS (Mocked Example):** `$4,820/mo -> $1,190/mo` (-75%). Moved nightly ticket tagging off GPT-4o onto Gemini 2.5 Flash-Lite Batch API and turned on prompt caching for a 2,400-token support system prompt.
- **DevTools Startup (Mocked Example):** `$11,400/mo -> $3,890/mo` (-66%). Kept Claude Opus 4.1 for complex code architecture, enabled 90%-off Anthropic cache reads, and routed 35% of simple boilerplate edits to a cheaper model.

## Frequently Asked Questions (5 Questions)

### 1. Is my data stored?
Your workload inputs stay in your browser (`localStorage`) until you click **Create Shareable URL** or save a report with your email. If you use the optional plain-English parser, your description goes to our server-side parser only to extract form fields and is not logged or sold. Saved public links (`/r/:id`) strip your email address and company name completely.

### 2. How accurate is this?
Every token price, prompt caching read/write rate, minimum cache prefix size, and 24-hour batch discount comes directly from official provider pricing pages (listed with URLs and check dates in `PRICING_SOURCES.md`). Levers run sequentially (`Right-Sizing -> Caching -> Batch -> Routing -> Committed Capacity`) so discounts are never stacked twice on the same dollar.

### 3. Why do you use AI only for the plain-English box?
LLMs are good at turning messy notes like *"40k chats a month with a long system prompt"* into form fields, and bad at dependable billing math. Keeping pricing lookups, quality tiers, and waterfall math 100% deterministic means every number is reproducible, and the calculator still works with AI turned off.

### 4. How do you decide which cheaper model is "good enough"?
Each model has a task-specific quality tier (Frontier, Strong Mid-Tier, Fast Economy) across six task types based on public benchmarks (LMArena, SWE-bench Verified, LiveBench, IFEval) and provider docs. Any workload set to *"Must stay frontier"* is never downgraded below Tier 3.

### 5. What if my stack is already efficient?
We tell you straight. If deterministic self-serve savings come out under `$50/month`, TokenAudit will not invent savings to push a migration. Instead, you can opt in to get emailed only when provider prices drop on the models you already run.
