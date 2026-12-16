# Architecture: TokenAudit by Meterline

## System Diagram

```mermaid
flowchart TB
  Visitor["Visitor (Browser / Mobile)"]
  Crawler["Social Crawler (X, Slack, LinkedIn)"]

  subgraph Client["React 19 + ES6 JavaScript SPA (Vite)"]
    IntakeUI["Plain-English Intake & CSV Import"]
    ReviewUI["Manual Workload Editor (localStorage)"]
    ClientEngine["Deterministic Cost Engine (src/lib/costEngine.js)"]
    ResultsUI["Results Dashboard + Recharts + Lead Form"]
  end

  subgraph Server["Node.js + Express Server (server.js)"]
    RateLimit["Per-IP Rate Limiter + Daily Budget Cap"]
    IntakeAPI["POST /api/intake (Zod + 15s timeout)"]
    ReportAPI["POST /api/reports & GET /api/reports/:id"]
    LeadAPI["POST /api/leads"]
    OgSSR["GET /r/:id (OG Meta Injection) & GET /api/og/:id.png"]
    Storage["Storage Layer (server/storage.js -> data/store.json)"]
  end

  Gemini["Gemini API (gemini-3.5-flash-lite, ThinkingLevel.MINIMAL)"]
  Resend["Resend Email API"]

  Visitor --> IntakeUI
  IntakeUI -->|"POST /api/intake (<=1500 chars)"| RateLimit
  RateLimit --> IntakeAPI
  IntakeAPI --> Gemini
  IntakeAPI -->|"Validated JSON + inferredFields"| ReviewUI
  ReviewUI -->|"User confirms/edits"| ClientEngine
  ClientEngine --> ResultsUI
  ResultsUI -->|"POST /api/reports"| ReportAPI
  ReportAPI -->|"Recomputes + strips PII"| Storage
  ResultsUI -->|"POST /api/leads"| LeadAPI
  LeadAPI --> Storage
  LeadAPI --> Resend
  Crawler -->|"GET /r/:id & /api/og/:id.png"| OgSSR
  OgSSR --> Storage
```

## Request Flow: Plain-English Input to Shareable Report

1. **Plain-English Intake (`POST /api/intake`)**
   - The visitor writes a short description (capped at 1,500 characters) or picks an example.
   - Express checks two per-IP rate limits (`3 req/min` and `12 req/hr`) plus the daily budget cap (`$2.50/day` and `1,500 calls/day`).
   - `server/intake.js` calls `gemini-3.5-flash-lite` with `ThinkingLevel.MINIMAL`, `responseMimeType: "application/json"`, and an explicit `responseSchema` under a 15-second `Promise.race` timeout.
   - `validateAndNormalizeIntakeJson()` parses the output and checks every field with Zod (`src/lib/intakeSchema.js`), rejecting negative counts, invalid ratios, or unknown model IDs.
   - If the call times out, hits a rate limit, or returns bad JSON, the server sends back a clear error and the UI scrolls straight to the manual editor.

2. **Review Before Calculation**
   - Extracted lines fill the manual form and save automatically to `localStorage`.
   - Any field listed in `inferredFields` gets an `Inferred` label next to it. Editing that field clears the flag.
   - No cost math runs until the user clicks **Confirm & Calculate** (or **Calculate Cost Breakdown**).

3. **Deterministic Cost Engine (`src/lib/costEngine.js`)**
   - Pure JavaScript functions shared between the browser and the Express server.
   - Runs a 5-step sequential waterfall on each workload line:
     1. **Model Right-Sizing:** picks the cheapest model that meets the line's task quality tier.
     2. **Prompt Caching:** runs on the recommended model using its actual cache read/write rates and minimum prefix size (assuming 95% cache hits and 5% writes).
     3. **24h Batch Pricing:** applies only to the post-cache spend on the batchable share of requests.
     4. **Complexity Routing:** splits post-batch spend between the recommended model and the cheapest small model using task-specific easy-request percentages.
     5. **Meterline Committed Capacity:** takes a flat 20% off whatever self-serve spend remains.

4. **Shareable Public Report and Lead Capture**
   - Clicking **Create Shareable URL** or submitting the post-results email form calls `POST /api/reports`.
   - The server re-runs `calculateAuditReport()` on the submitted workload lines so client-edited dollar figures are never trusted, strips all PII, generates a 10-character `nanoid`, and saves the report.
   - `GET /r/:id` injects HTML-escaped Open Graph and Twitter/X meta tags pointing to `/api/og/:id.png`. That route renders a `1200x630` PNG with `@resvg/resvg-js` showing the annual savings figure (an SVG version is also available at `/api/og/:id.svg`).
   - `POST /api/leads` validates the email with Zod, applies a `6 req/hr` per-IP limit, stores the lead privately alongside `reportId`, and emails the report link through Resend (`server/email.js`).

## Why This Stack

- **Plain ES6+ JavaScript over TypeScript:** With a 6-day deadline and a solo codebase, plain JavaScript let me ship, test, and debug faster with zero compile step on the backend (`node server.js` runs directly). Because compile-time types do not catch malformed LLM responses or bad HTTP payloads at runtime anyway, I paired plain JS with strict **Zod** schemas at every boundary (AI intake, report saving, and lead capture), **ESLint** (`eslint.config.js`) in CI to catch undefined variables and hook bugs, and 13 Vitest unit tests covering the cost engine.
- **React 19 + Vite:** Fast local reloads, clean modular components (`.jsx`), and a small production bundle.
- **Express (`server.js`):** One small Node server handles Gemini proxying (keeping `GEMINI_API_KEY` off the client), IP rate limits, daily spend caps, OG meta tag injection on `/r/:id`, and PNG card generation.
- **Tailwind CSS v4:** Fast styling with no extra component-library bundle weight.
- **Zod:** Runtime schema validation for untrusted LLM output, API bodies, and lead forms.
- **Recharts + Vitest:** Clean SVG bar chart for lever contributions and fast unit tests with no external dependencies.

## Keeping LLM Cost and Latency Bounded

- **Fast, cheap model:** `gemini-3.5-flash-lite` with `ThinkingLevel.MINIMAL` responds in roughly 1 to 2 seconds and costs under `$0.0005` per call.
- **Input cap:** Both the textarea and `POST /api/intake` enforce a 1,500-character limit (~400 input tokens max).
- **Rate limits:** Per-IP sliding windows (`3/min` and `12/hr`) stop tight loops and basic abuse.
- **Hard daily spend cap:** `server/storage.js` tracks UTC daily calls and estimated USD cost from `usageMetadata` (falling back to `$0.002/call` if metadata is missing). Once daily spend reaches `$2.50` (half the `$5/day` target) or `1,500` calls, `/api/intake` returns HTTP `429` (`DAILY_BUDGET_CAP_REACHED`) and points the user to the manual form.
- **Timeout:** A 15-second `Promise.race` cap cancels slow upstream requests with HTTP `504`.

## Scaling to 10,000 Reports a Day

At 10,000 reports per day (~7/min average, ~50 to 100/min during a launch spike):

1. **Database:** Replace the JSON file inside `server/storage.js` with Postgres (Neon or Supabase) behind connection pooling, with indexes on `reports(id)` and `leads(email, created_at)` so concurrent writes do not contend on a single file.
2. **Shared Rate Limiter and Budget Counter:** Move `createRateLimiter` and the daily spend counter from process memory into Redis (`INCRBYFLOAT` with a midnight UTC expiry) so limits work across multiple server instances.
3. **CDN Caching for OG Cards:** Put Cloudflare in front of `/api/og/:id.png` with `Cache-Control: public, max-age=86400, immutable` because saved reports do not change.
4. **Background Email Queue:** Move Resend calls onto a lightweight queue (BullMQ, Inngest, or Cloud Tasks) with retries so `POST /api/leads` stays fast even if the mail provider slows down.
5. **Intake Caching and Bot Protection:** At 10,000 reports/day (~4,000 AI intake calls/day), Gemini spend is still around `$2 to $4/day`. Adding Redis caching keyed by SHA-256 hash of the input text (which catches repeated clicks on example prompts) and Cloudflare Turnstile on `/api/intake` would keep spend well controlled before raising the daily cap.
