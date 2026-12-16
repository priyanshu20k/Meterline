# Model Quality Tiers by Task Type

Every model in `src/lib/pricingCatalog.js` has a numeric quality tier (`3 = Frontier`, `2 = Strong Mid-Tier`, `1 = Fast Economy`) scored separately for each of the six task types. A model that reaches Tier 3 for classification (like `gpt-4.1-mini` or `gemini-2.5-flash`) is not automatically Tier 3 for multi-step agentic tool use.

## How Quality Requirements Filter Models

- **Must stay frontier:** only considers models with `tier >= 3` for that task.
- **Good enough is fine:** considers models with `tier >= 2` for that task.
- **Cheapest that works:** considers models with `tier >= 1` for that task.

## Public Benchmarks & Docs Used

1. **Chatbot Arena / LMArena Leaderboard** (chat, instruction following, coding): https://lmarena.ai/leaderboard
2. **SWE-bench Verified** (code generation and repo bug fixing): https://www.swebench.com/
3. **LiveBench** (reasoning, coding, language, instruction following): https://livebench.ai/
4. **OpenAI GPT-4.1 Benchmarks** (SWE-bench Verified, Aider Polyglot, MultiChallenge, IFEval): https://openai.com/index/gpt-4-1/
5. **Anthropic Claude 4 System Card** (SWE-bench Verified, TAU-bench tool use): https://www.anthropic.com/news/claude-4
6. **Google Gemini 2.5 Report** (GPQA Diamond, Aider Polyglot, MRCR long-context RAG): https://deepmind.google/technologies/gemini/
7. **DeepSeek-R1 & V3 Reports** (MATH-500, LiveCodeBench, MMLU-Pro): https://github.com/deepseek-ai/DeepSeek-R1
8. **Mistral Model Docs** (Mistral Large 2, Medium 3, Small 3.1): https://docs.mistral.ai/getting-started/models/models_overview/
9. **Meta Llama 3.3 / Llama 4 Model Cards** (IFEval, MMLU, multilingual and RAG evals): https://www.llama.com/

## Task-by-Task Tier Matrix

| Model | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-Step | Basis |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Claude Opus 4.1** | 3 | 3 | 3 | 3 | 3 | 3 | Top SWE-bench Verified and TAU-bench tool-use scores (Anthropic Claude 4 report) |
| **Claude Sonnet 4** | 3 | 3 | 3 | 3 | 3 | 3 | ~72.7% SWE-bench Verified and high tool-use reliability (Anthropic Claude 4 report) |
| **GPT-4.1** | 3 | 3 | 3 | 3 | 3 | 3 | 54.6% SWE-bench Verified, strong MultiChallenge and 1M-context RAG (OpenAI GPT-4.1 post) |
| **Gemini 2.5 Pro** | 3 | 3 | 3 | 3 | 3 | 3 | Top LMArena overall and coding scores, strong MRCR long-context RAG (Google report) |
| **DeepSeek-R1** | 3 | 3 | 3 | 3 | 3 | 2 | Strong reasoning and coding on LiveBench/MATH-500; Tier 2 on Agentic due to weaker parallel tool calling |
| **GPT-4o** | 3 | 3 | 3 | 2 | 3 | 2 | Good chat and RAG on LMArena, but behind GPT-4.1 and Claude 4 on SWE-bench coding and multi-step agents |
| **GPT-4.1 mini** | 2 | 3 | 2 | 2 | 2 | 2 | Outperforms GPT-4o on instruction following and structured extraction (OpenAI evals), so Tier 3 for classification |
| **Gemini 2.5 Flash** | 2 | 3 | 3 | 2 | 3 | 2 | Strong LiveBench instruction following and 1M-context retrieval make it Tier 3 for extraction, summarisation, and RAG |
| **DeepSeek-V3 (Chat)** | 2 | 3 | 3 | 2 | 2 | 2 | Matches older flagship models on extraction and summarisation on LiveBench at roughly 10x lower cost |
| **Mistral Large 2** | 2 | 3 | 3 | 2 | 2 | 2 | Strong MMLU and multilingual extraction; trails GPT-4.1, Claude 4, and Gemini 2.5 Pro on coding and agents |
| **Llama 3.3 70B (Groq)** | 2 | 3 | 2 | 2 | 2 | 2 | ~92% IFEval puts it at Tier 3 for structured classification/extraction; Tier 2 for open-ended coding and chat |
| **Claude 3.5 Haiku** | 2 | 2 | 2 | 2 | 2 | 1 | Solid mid-tier across chat, RAG, and coding; Tier 1 on multi-step agents where small errors compound |
| **Mistral Medium 3** | 2 | 2 | 2 | 2 | 2 | 2 | Benchmarks near Sonnet 3.7 on enterprise tasks; placed at Tier 2 across all six tasks |
| **Llama 4 Scout 17B (Groq)** | 2 | 2 | 2 | 1 | 2 | 1 | Good RAG, summarisation, and chat value on Groq; weaker on multi-file coding and agentic planning |
| **GPT-4.1 nano** | 1 | 2 | 1 | 1 | 1 | 1 | Built for fast classification and extraction (Tier 2); economy tier for prose, coding, and agents |
| **Gemini 2.5 Flash-Lite** | 1 | 2 | 2 | 1 | 2 | 1 | Reliable structured extraction, short summaries, and grounded RAG at $0.10/M input |
| **Mistral Small 3.1** | 1 | 2 | 1 | 1 | 1 | 1 | High-throughput structured JSON extraction (Tier 2); economy tier elsewhere |
| **DeepSeek-R1 Distill 32B** | 1 | 2 | 1 | 1 | 1 | 1 | Good distilled reasoning for structured classification; less polished for open chat |
| **Llama 3.1 8B Instant** | 1 | 1 | 1 | 1 | 1 | 1 | $0.05/M economy baseline for `cheapest_that_works` and easy-routed requests |

## Judgment Calls

1. **Strict bar for `agentic_multistep`:** Public leaderboards lean heavily on single-turn prompts. In multi-step tool loops, one dropped JSON key breaks the whole run. Only `claude-opus-4-1`, `claude-sonnet-4`, `gpt-4.1`, and `gemini-2.5-pro` are marked Tier 3 for agentic work.
2. **DeepSeek-R1 latency and data residency:** DeepSeek-R1 is much cheaper than US-hosted frontier models, so it often wins on price for `must_stay_frontier` tasks. Because some companies cannot send data to China-hosted endpoints or wait for long chain-of-thought responses, the Top 3 comparison table always mixes providers so `Gemini 2.5 Pro`, `GPT-4.1`, or `Claude Sonnet 4` appear alongside it with plain trade-off notes.
3. **Complexity routing split percentages:** No benchmark gives one exact easy/hard split for every app. The calculator uses conservative per-task estimates based on RouteLLM and FrugalGPT findings and prints the exact split right on each workload card:
   - `classification_extraction`: **70%** easy
   - `chat`: **55%** easy
   - `rag_qa`: **50%** easy
   - `summarisation`: **45%** easy
   - `code_generation`: **35%** easy
   - `agentic_multistep`: **25%** easy
