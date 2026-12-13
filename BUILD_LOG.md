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