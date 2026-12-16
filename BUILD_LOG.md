## Day 1
2026-12-12

**Hours worked:** 2

**Shipped today:** Scaffolded the Meterline React + Vite (plain JS) app, installed backend and frontend dependencies, configured Tailwind v4, Oxlint, and Vitest, added `.env.example`, and set up GitHub Actions CI.

**Learned:** Plain JavaScript paired with Zod for runtime validation and Oxlint in CI lets me ship faster under a 6-day deadline without losing safety on LLM outputs.

**Stuck on:** Nothing blocking yet; finalizing the exact pricing table and model tiers for the 6 providers next.

**Tomorrow:** Build `PRICING_SOURCES.md`, `MODEL_TIERS.md`, the deterministic `costEngine.js` with waterfall lever math, and unit tests.


---

## Day 2
2026-12-13

**Hours worked:** 3

**Shipped today:** Built the 6-provider pricing catalog (`src/lib/pricingCatalog.js`), deterministic waterfall cost engine (`src/lib/costEngine.js`), Vitest unit test suite (`tests/costEngine.test.js`), and documented sources and tier mappings in `PRICING_SOURCES.md` and `MODEL_TIERS.md`. Updated `package.json` so CI enforces passing unit tests.

**Learned:** Keeping the cost math strictly deterministic and separate from the LLM intake layer makes edge cases (caching, batch discounts, and model routing) much easier to test and verify.

**Stuck on:** Making sure Oxlint and Vitest pass cleanly with the new engine modules.

**Tomorrow:** Add Zod intake validation (`src/lib/intakeSchema.js`), intake tests, and the Express backend (`server.js` + `server/`).

---

## Day 3
2026-12-14

**Hours worked:** 3

**Shipped today:** Added Zod workload intake validation (`src/lib/intakeSchema.js`), intake schema unit tests (`tests/intakeValidation.test.js`), Express backend (`server.js` with `server/intake.js`, `server/storage.js`, `server/email.js`, and `server/ogCard.js`), and documented the LLM extraction prompt in `PROMPTS.md`.

**Learned:** Validating structured LLM extraction output with Zod before passing workloads into the deterministic cost engine prevents malformed model names or negative token counts from breaking downstream math.

**Stuck on:** Keeping server modules clean under Oxlint while wiring Postgres fallback storage and OG card generation.

**Tomorrow:** Build the React UI components and dashboard layout to connect the intake flow to the deterministic cost breakdown.

## Day 4
2026-12-15
**Hours worked:** 5
**Shipped today:** Integrated the React 19 frontend (`Header`, `IntakeSection`, `ResultsView`, `MethodologyAndPricing`) with the Express 5 server on port 3000, updated catch-all routing (`/{*splat}`), configured local `.env` with Gemini API intake, and verified AI workload extraction, cost calculation, shareable `/r/:id` reports, OG PNG previews, and lead capture.
**Learned:** Express 5 requires named wildcard parameters (`/{*splat}`) instead of bare `*` routes, and Windows browsers reject navigating directly to `0.0.0.0` even when Node binds to `0.0.0.0`.
**Stuck on:** Resolved initial `GEMINI_API_KEY` fallback and placeholder `DATABASE_URL` connection issues by separating local `.env` preview values from `.env.example`.
**Tomorrow:** Add `.github/workflows/ci.yml` for automated lint and test checks, connect Postgres and Resend, deploy to Render, and run Lighthouse mobile audits.
---

## Day 5
2026-12-16

**Hours worked:** 4

**Shipped today:** Added GitHub Actions CI (`.github/workflows/ci.yml`), deployed TokenAudit to Render at `https://meterline.onrender.com` with Neon Postgres and Resend email integration, optimized Lighthouse Mobile performance (deferred Google Fonts until post-load, split `ResultsView`, `MethodologyAndPricing`, `costEngine`, and Zod `intakeSchema` into lazy chunks, and added immutable caching for `/assets`), and completed the 12-file documentation suite.

**Learned:** Synchronous Zod schema evaluation and Google Font swaps during initial load dominated mobile Total Blocking Time; deferring font injection until after `window.load` and splitting heavy parsers/charts into dynamic imports cut mobile TBT to `80 ms` and lifted Lighthouse Mobile Performance to `94` (`Accessibility: 93`, `Best Practices: 100`).

**Stuck on:** Early code-splitting attempts triggered double-commit TBT spikes until `setTimeout(..., 0)` re-renders were removed and asset caching was tuned.

**Next:** Complete live production smoke tests on `https://meterline.onrender.com` (Neon `/r/:id` persistence, `/api/og/:id.png` rendering, Resend email delivery) and record real interview notes in `CUSTOMER_CONVERSATIONS.md`.
