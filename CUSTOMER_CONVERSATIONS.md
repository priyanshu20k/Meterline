# Customer Conversations

Summary of three conversations with software engineers working on production and client LLM applications, plus public company/industry spend context where org-level billing is centrally managed.

## Public Company & Industry Spend Context (Reference)

- **Industry Monthly LLM API Spend Benchmarks (Menlo Ventures / a16z CIO / Ramp):** Early-stage/small product teams $1k–$10k/mo; growth-stage startups $20k–$100k+/mo; large enterprises $500k–$1M+/mo org-wide ($500–$15k/mo per squad/pilot). Enterprise API spend split: Anthropic ~55%, OpenAI ~31%, Google Gemini & open-weight ~14%.
- **Pine Labs (Feb 2026 OpenAI partnership):** Partnered with OpenAI as a reasoning layer across its merchant fintech stack, launching the Agentic Commerce Suite, Pine Labs One merchant agents, and MCP/OpenAI SDK developer toolkits.
- **Oracle / Oracle India (OpenAI + Cohere via OCI):** Partnered with OpenAI (enterprise API, ChatGPT Work, and Codex via Oracle Marketplace, plus Oracle AI Workspace) alongside Cohere (Command & Embed models) in OCI Generative AI.
- **Twinleaves:** Private startup/growth retail-tech platform with no publicly disclosed LLM vendor billing (benchmark range $1k–$10k/mo for early/growth teams).

---

## Conversation 1: Ashish Kumar (Pine Labs)
- **Role:** SDE 1 (~3 years experience)
- **Company Stage:** Pine Labs (Growth / Enterprise FinTech)
- **Approx. Monthly LLM Spend:** Undisclosed (managed centrally at the team/organizational level rather than exposed to individual SDEs)

**Notes:**
Ashish builds LLM-backed fintech features and workflow automation using OpenAI and enterprise AI services. Although his team considers routing tasks across different models by complexity, integration effort and production reliability slow down switches. His main gap is feature-level token visibility: knowing which workflow burns the most tokens without risking output quality.

**Direct Quotes:**
- *"Yes, we work with LLM-based technologies, mainly for AI-powered applications and automation. OpenAI and other enterprise AI solutions are relevant to our ecosystem."*
- *"I don't have access to the exact monthly API spending figures because those are generally managed at the team or organizational level."*
- *"Our use cases include AI-powered commerce, intelligent agents, workflow automation, and integrating AI capabilities into applications."*
- *"We have considered using different models depending on the complexity of tasks. However, quality, reliability, and integration effort are important factors when making changes."*
- *"The biggest challenge is understanding which features or workflows consume the most tokens and identifying opportunities to optimize costs without affecting performance."*

**Most surprising thing they said:**
Even engineers shipping multi-agent and AI-commerce workflows rarely see the monthly API bill because spend is managed centrally, yet they still need to pinpoint per-feature token burn.

**What it changed in the product:**
Confirmed keeping plain-English intake (no invoice needed upfront), per-line breakdown, and shareable `/r/:id` links so engineers can pass cost evidence to budget owners.

---

## Conversation 2: Siddharth (Oracle India)
- **Role:** Software Engineer / Member of Technical Staff (3+ years experience)
- **Company Stage:** Oracle India (Enterprise Cloud & Software)
- **Approx. Monthly LLM Spend:** Undisclosed (enterprise LLM usage and billing are centrally managed)

**Notes:**
Siddharth works with generative AI tools across software development, code generation, debugging, documentation, and enterprise application workflows. Like Ashish at Pine Labs, he does not see exact monthly spend figures because enterprise billing sits centrally. Switching models is something his team takes seriously, but security, accuracy, and formal evaluation block ad-hoc downgrades. His biggest pain point is tracking token burn across multiple applications and teams in one place.

**Direct Quotes:**
- *"Yes, we have exposure to generative AI technologies, including enterprise AI platforms and LLM-powered development tools."*
- *"I don't have visibility into the exact monthly spending because enterprise usage and billing are generally managed centrally."*
- *"Common use cases include software development assistance, code generation, debugging, documentation, and AI-powered enterprise applications."*
- *"Model selection and optimization are important considerations. However, any changes need proper evaluation for accuracy, reliability, security, and performance."*
- *"One challenge is getting visibility into token consumption across different applications and teams. It would be useful to have a centralized dashboard that identifies usage patterns and highlights potential cost optimizations."*

**Most surprising thing they said:**
Rather than just cutting unit token prices, enterprise developers worry equally about security sign-off and cross-team usage visibility before swapping models.

**What it changed in the product:**
Highlighted multi-line workload grouping, `must_stay_frontier` security/quality guardrails, and CSV usage import (Import OpenAI / Anthropic Usage CSV) for auditing consumption across multiple apps.

---

## Conversation 3: Lucky Anand (Twinleaves)
- **Role:** Frontend Developer (~2 years experience)
- **Company Stage:** Twinleaves (Startup / Growth Retail-Tech)
- **Approx. Monthly LLM Spend:** Undisclosed (handled at the organizational level)

**Notes:**
Lucky works on frontend development and automation at Twinleaves, where the team uses AI tools for developer productivity, content generation, and exploring retail-tech AI integrations. Unlike large enterprises with formal model-eval gates, their team has not yet systematically explored prompt caching, batching, or routing, and struggles to see which requests drive costs.

**Direct Quotes:**
- *"Yes, we explore and use AI tools and LLM-based services for development and automation, depending on project needs."*
- *"I don't have direct visibility into the company's complete monthly API spending because it is handled at the organizational level."*
- *"Our potential use cases include improving development productivity, automating repetitive tasks, generating content, and exploring AI integrations into retail-tech applications."*
- *"We try to be mindful of API usage, but systematic optimization through caching, batching, or model routing is something that could be explored further."*
- *"The biggest challenge is getting a clear breakdown of API usage and understanding where money is being spent. A dashboard showing expensive requests and possible savings would be useful."*

**Most surprising thing they said:**
Even at a growth-stage retail-tech team actively exploring AI features, caching, batching, and routing are still unimplemented because engineers lack a clear per-request cost breakdown.

**What it changed in the product:**
Reinforced highlighting expensive lines first in the Results breakdown (Per-workload breakdown) and showing individual monthly savings across right-sizing, caching, batching, and routing in one view.