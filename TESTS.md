# Automated Test Suite

All tests run with **Vitest** in under 2 seconds and do not call external APIs.

## Running the Tests

```bash
npm test
```

To run the same checks as `.github/workflows/ci.yml`:

```bash
npm run lint && npm test && npm run build
```

## Test List (13 Tests)

### `tests/costEngine.test.js` (9 tests)

| # | Test Name | What It Checks |
| :--- | :--- | :--- |
| 1 | `calculates exact baseline monthly cost from published per-token prices` | Checks baseline input/output token math against official GPT-4o and Claude Opus 4.1 list rates. |
| 2 | `proves levers are never double-counted (exact waterfall conservation invariant)` | Verifies `downgrade + caching + batch + routing + optimizedCost === currentCost`, confirms caching runs on the recommended model rather than the replaced Opus model, and checks Meterline's 20% discount applies only to remaining spend. |
| 3 | `respects must_stay_frontier quality guardrails and never downgrades below Tier 3` | Confirms a `must_stay_frontier` code generation line stays on a Tier 3 model. |
| 4 | `enforces provider minimum prefix token thresholds and Anthropic 1.25x cache write surcharge` | Checks that prefixes under a provider's minimum token count (500 < 1,024) yield `$0` cache savings, and that valid prefixes account for Anthropic's 1.25x cache write cost on the 5% write share. |
| 5 | `applies batch discount strictly on post-caching spend and returns $0 when unsupported` | Verifies the 50% batch discount runs on post-cache spend for OpenAI and returns `$0` for DeepSeek (no 24h Batch API modeled). |
| 6 | `does not apply complexity routing when line already targets cheapest_that_works` | Confirms routing savings are `$0` when a line already picks the cheapest tier. |
| 7 | `honestly classifies already-efficient (<$50/mo) and high-savings (>$1,000/mo) stacks` | Verifies `already_efficient` for a small Groq Llama 8B workload and `high_savings` with exact 12x annual totals for a high-spend GPT-4o workload. |
| 8 | `produces three distinct model comparison options per workload line` | Confirms every line gets 3 unique models in `topOptions`, including the recommended choice. |
| 9 | `classifies a $300/mo already-optimized stack as already_efficient even though Meterline 20% exceeds $50` | Confirms Meterline's 20% discount does not hide an already-optimized workload with `$0` self-serve savings. |

### `tests/intakeValidation.test.js` (4 tests)

| # | Test Name | What It Checks |
| :--- | :--- | :--- |
| 10 | `accepts valid structured LLM JSON output and preserves inferred field markers` | Checks that valid multi-line LLM JSON passes Zod validation, maps catalog IDs, and keeps `inferredFields` intact for the review step. |
| 11 | `rejects malformed or non-JSON LLM output so the UI falls back to the manual form` | Confirms plain text or broken JSON is rejected cleanly so the UI can fall back to the manual editor. |
| 12 | `rejects JSON that violates schema constraints or hallucinates unknown model IDs` | Checks that negative request counts, prefix shares over `0.95`, and unknown model slugs fail validation. |
| 13 | `deterministically parses OpenAI/Anthropic console usage CSV exports` | Verifies the CSV importer aggregates multi-row exports into per-request token averages and valid catalog model IDs. |
