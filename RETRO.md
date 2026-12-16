# Retrospective

## 1. The hardest bug you hit, and how you found it

The hardest bug showed up while building the sequential optimization waterfall for workloads that combine model switching, prompt caching, 24-hour batch pricing, and complexity routing at the same time. In my first pass at `src/lib/costEngine.js`, I picked the recommended model by comparing raw list prices, calculated caching on the current model's input rate, and then subtracted routing savings computed from uncached base costs. When I tested a Claude Opus 4.1 workload (`$15/M` input) with a 70% repeated prefix and 40% batch share, the four lever bars added up to more than the user's actual monthly bill. A `Math.max(0, ...)` clamp hid the negative number on screen until I checked the breakdown.

I caught it while writing the conservation test (`downgrade + caching + batch + routing + optimizedCost === currentCost`). At first I thought it was a floating-point rounding issue in token division, so I logged each intermediate dollar balance. That showed two logic errors: caching was running on the replaced Opus model instead of `recommendedModel`, and routing was comparing uncached prices instead of post-cache, post-batch prices. I refactored the engine so every lever takes only the remaining spend from the previous step, and added `getEffectiveSelfServeCost()` so routing and the Top 3 comparison table compare apples-to-apples costs. Later I caught a second related edge case where a `$300/mo` already-optimized workload got flagged as `moderate` because Meterline's 20% discount was `$60`. Changing the threshold check to look strictly at `selfServeMonthlySavings < 50` fixed it and became test #9.

## 2. A decision you reversed during the week, and what changed your mind

At the start of the week I planned to ship TokenAudit as a static client-side React app using Base64-encoded query strings for shareable URLs. That sounded simple because there would be no backend storage to maintain and every share link would work statelessly.

I reversed that call for two practical reasons. First, social crawlers on Slack, X, and LinkedIn do not run client-side JavaScript, so a static SPA cannot serve report-specific Open Graph tags or dynamic preview images. On top of that, a browser-only app cannot keep `GEMINI_API_KEY` secret or enforce real per-IP rate limits and a `$2.50/day` spend cap on `/api/intake`. Second, having a real Express backend (`server.js` and `server/storage.js`) meant `POST /api/reports` could recompute the deterministic report on the server instead of trusting client numbers, keep lead emails completely out of public report records, and inject escaped `<meta property="og:*">` tags on `GET /r/:id`. Halfway through testing I also reversed my choice of serving `.svg` for the OG card and added `@resvg/resvg-js` to render real `1200x630` PNGs at `/api/og/:id.png` because X and Slack reject SVG preview images. Moving to a single Express + Vite server took a few extra hours but solved security, rate limiting, and link previews cleanly.

## 3. How your intake prompt evolved

The example workload from the assignment brief broke my first intake prompt in two clear ways:

> `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."`

In v1, the system prompt only named the six providers and asked for JSON matching a short description. On that input, the model returned `"modelId": "gpt-4-turbo"` for the support bot (which was not in our catalog), left `"modelId": ""` blank for the ticket tagging job because no model was repeated there, and returned `repeatedPrefixShare: 65` and `batchableShare: 100` as whole percentages instead of `0.65` and `1.0`. Every one of those failed Zod validation and kicked the user straight to the manual fallback.

To fix it, I generated `MODEL_LIST_FOR_PROMPT` dynamically from `MODEL_CATALOG` so all 19 exact `provider:model` IDs sit inside `INTAKE_SYSTEM_PROMPT`. I added explicit alias examples (`"GPT-4" -> "openai:gpt-4o"`), told the parser to default omitted models to `"openai:gpt-4o"` while adding `"modelId"` to `inferredFields`, and wrote `(0.0 to 0.95)` and `(0.0 to 1.0)` in both the prompt rules and Gemini's `responseSchema` field descriptions. Finally, when live testing showed `gemini-4-hydrogen` taking over 20 seconds and timing out, I switched to `gemini-3.5-flash-lite` with `ThinkingLevel.MINIMAL`, dropping extraction time to roughly 1.7 seconds.

## 4. How you used AI coding tools

I used AI coding tools throughout the week to speed up scaffolding, React JSX components, Tailwind layout code, Recharts setup, and first drafts of the Markdown docs. Having an assistant helped me move fast on repetitive form controls, Zod schemas, and the initial SVG layout for the Open Graph card so I had more time to spend on edge cases and testing.

There were three places where I did not trust generated output and checked everything by hand: (1) official provider token rates, caching multipliers, and minimum cache token sizes, (2) the waterfall cost conservation math, and (3) customer interviews. Early on, the assistant suggested outdated GPT-4o prices (`$5/$15`) and claimed Mistral offered a 75% prompt caching discount, which is not on Mistral's pricing page. That was a good reminder to verify every single number against official provider docs and record URLs and check dates in `PRICING_SOURCES.md`. For the engine, I wrote Vitest assertions checking exact dollar conservation, Anthropic's 1.25x cache write surcharge, and the `<$50/mo` honest-verdict boundary instead of eyeballing generated arithmetic. I also kept `CUSTOMER_CONVERSATIONS.md` as an unfilled interview template rather than letting an AI invent fake founder quotes.

## 5. Self-rating (1 to 10)

- **Discipline: 8/10.** All six MVP features, both bonus features (CSV import and `/widget.js`), 13 passing tests, GitHub Actions CI, and all required docs are done and verified. The main gap left before final submission is finishing the three real customer interviews and syncing the multi-day git commit history.
- **Code quality: 8.5/10.** Clean ES6+ JavaScript checked by ESLint, a pure cost engine separated from React and Express I/O, strict Zod validation at every API boundary, and clear separation between public reports and private lead records. One area I would still improve in production is moving file-based storage and in-memory rate limiting to Postgres and Redis.
- **Design sense: 8/10.** Clean typography (`Bricolage Grotesque`, `Plus Jakarta Sans`, and `JetBrains Mono` with tabular numbers), calm contrast, no cluttered badge chips, and a results page that reads clearly on mobile and desktop. A couple of dense tables still rely on horizontal scroll on narrow screens.
- **Problem-solving: 8.5/10.** Caught and fixed the waterfall double-counting bug, solved social crawler OG image compatibility with `@resvg/resvg-js` PNGs instead of Chromium, and fixed a real 20-second AI timeout by switching models and lowering thinking overhead.
- **Product thinking: 8/10.** Honest handling of already-lean stacks (`<$50/mo`), lead capture strictly after results, and shareable `/r/:id` cards tied into the unit economics model. The GTM assumptions still need real user feedback to validate conversion rates.
