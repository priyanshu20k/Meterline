# Pricing Sources

Every token rate, prompt caching read/write rate, minimum cacheable prefix threshold, and 24-hour batch discount in `src/lib/pricingCatalog.js` traces to the official provider pricing pages below.

## OpenAI
- gpt-4o: input $2.50 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-10
- gpt-4.1: input $2.00 / output $8.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-10
- gpt-4.1-mini: input $0.40 / output $1.60 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-10
- gpt-4.1-nano: input $0.10 / output $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-10
- Prompt caching (gpt-4o): write $2.50 (standard) / read $1.25 per 1M tokens (50% off, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-10
- Prompt caching (gpt-4.1 family): write standard / read 75% off ($0.50 / $0.10 / $0.025 per 1M tokens, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-10
- Batch API: 50% off standard input and output for 24h async jobs — https://platform.openai.com/docs/guides/batch — checked 2026-12-10

## Anthropic
- claude-opus-4-1: input $15.00 / output $75.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-10
- claude-sonnet-4: input $3.00 / output $15.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-10
- claude-3-5-haiku: input $0.80 / output $4.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-10
- Prompt caching (5m TTL): write 1.25x ($18.75 / $3.75 / $1.00) / read 0.1x ($1.50 / $0.30 / $0.08) per 1M tokens (min 1,024 tokens Opus/Sonnet; 2,048 tokens Haiku) — https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching — checked 2026-12-10
- Message Batches API: 50% off standard input and output for 24h async jobs — https://docs.anthropic.com/en/docs/build-with-claude/batch-processing — checked 2026-12-10

## Google (Gemini)
- gemini-2.5-pro: input $1.25 / output $10.00 per 1M tokens (prompts <= 200k tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-10
- gemini-2.5-flash: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-10
- gemini-2.5-flash-lite: input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-10
- Context caching: write standard / read 75% off ($0.3125 / $0.075 / $0.025 per 1M tokens; min 2,048 Pro, 1,024 Flash) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-10
- Batch API: 50% off standard input and output — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-10

## Mistral
- mistral-large-latest (Mistral Large 2): input $2.00 / output $6.00 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-10
- mistral-medium-latest (Mistral Medium 3): input $0.40 / output $2.00 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-10
- mistral-small-latest (Mistral Small 3.1): input $0.10 / output $0.30 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-10
- Prompt caching: not modeled (no native prefix caching discount tier published) — https://mistral.ai/pricing — checked 2026-12-10
- Batch API: 50% off standard rates — https://docs.mistral.ai/capabilities/batch/ — checked 2026-12-10

## DeepSeek
- deepseek-reasoner (DeepSeek-R1): input $0.55 / output $2.19 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-10
- deepseek-chat (DeepSeek-V3): input $0.27 / output $1.10 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-10
- deepseek-r1-distill-qwen-32b (hosted via Together AI serverless): input $0.20 / output $0.20 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-10
- Context caching (DeepSeek API): write standard / read $0.14 (Reasoner) and $0.07 (Chat) per 1M tokens (min 64 tokens, automatic) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-10
- Batch API: not modeled (DeepSeek offers UTC off-peak windows rather than a guaranteed 24h Batch API; excluded to keep estimates conservative) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-10

## Groq (Hosted Open-Weight Meta Llama)
- llama-3.3-70b-versatile: input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-10
- llama-4-scout-17b-16e-instruct: input $0.11 / output $0.34 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-10
- llama-3.1-8b-instant: input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing/ — checked 2026-12-10
- Prompt caching: not modeled (no native prefix cache discount published on Groq LPU serverless) — https://groq.com/pricing/ — checked 2026-12-10
- Batch API: 50% off standard rates for 24h async jobs — https://console.groq.com/docs/batch — checked 2026-12-10

## Meterline Committed Capacity Assumption
- Flat 20% discount applied strictly after self-serve optimizations (model right-sizing, prompt caching, batch pricing, and complexity routing), as specified in the assignment brief.
