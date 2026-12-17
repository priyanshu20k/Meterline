# TokenAudit by Meterline

TokenAudit is a free LLM API cost calculator with no login wall. You can describe your AI workloads in plain English, upload an OpenAI or Anthropic usage CSV, or type the numbers in directly. It runs a deterministic cost breakdown across 19 models from 6 providers using five optimization levers: model right-sizing, prompt caching, 24-hour batch pricing, complexity routing, and Meterline's 20% committed-use discount.

## Live Deployment

- **Live URL:** https://meterline.onrender.com
- **Demo Video:** *(Add your 2-minute walkthrough link here)*

## Screenshots

### 1. Hero & Plain-English Workload Intake
![Hero banner and plain-English workload intake](docs/screenshots/01-hero-intake.png)

### 2. Savings Summary & Sequential Lever Waterfall
![Headline savings summary and sequential optimization lever waterfall](docs/screenshots/02-savings-waterfall.png)

### 3. Shareable Public Audit (PII Stripped)
![Public shared audit report for sample slug QzKpuu4If2](docs/screenshots/03-public-audit.png)

### 4. Dynamic OpenGraph Preview Card
![Generated OpenGraph preview card for shared report QzKpuu4If2](docs/screenshots/04-og-share-card.png)

> Note: Screenshot 2 captures a separate sample audit run ($7,537/yr), while screenshots 3 and 4 show the live shared report `QzKpuu4If2` ($4,515/yr).

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

| Variable | Required | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (needed for AI intake) | Used only on the server by `@google/genai` to parse plain-English input. Manual entry and CSV upload work fine without it. |
| `APP_URL` | Recommended in production | Public origin (for example `https://meterline.onrender.com`) used when generating `/r/:id` links and Open Graph tags. |
| `RESEND_API_KEY` | Optional | Sends report links by email via Resend. If left blank, reports still save and the UI shows a local preview receipt. |
| `EMAIL_FROM` | Optional | Verified sender address for Resend (defaults to `TokenAudit by Meterline <reports@tokenaudit.dev>`). |

### 3. Run locally
```bash
npm run dev
```
This starts the Express + Vite dev server on `http://localhost:3000`.

### 4. Lint, test, and build
```bash
npm run lint
npm test
npm run build
npm start
```

### 5. Deploy
TokenAudit runs as a standard Node.js web service (Render, Fly.io, Railway, or Cloud Run):
- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Port:** `3000` (or the platform `PORT` environment variable)

## Key Decisions

1. **Sequential waterfall math instead of stacked percentages**
   A lot of cost calculators multiply separate discounts together (like 70% off from switching models plus 75% off from caching) and end up claiming savings on a model they just told you to drop. Here, each lever runs in order (`Right-Sizing -> Caching -> Batch -> Routing -> Meterline Committed`) on whatever spend is left from the previous step. That way the numbers always add up (`sum(levers) + optimizedSpend === currentSpend`).

2. **LLM only for parsing text, never for math**
   An LLM is useful for turning messy notes like "40k support chats a month with a long system prompt" into form fields, but unreliable for token pricing and billing math. Keeping `@google/genai` behind `POST /api/intake` with Zod validation, a 15-second timeout, and a `$2.50/day` spend cap keeps API costs predictable and lets the rest of the app work with AI switched off.

3. **Express server with Vite middleware instead of a static SPA**
   Link unfurlers on Slack, X, and LinkedIn do not execute client-side JavaScript. Handling `/r/:id` on the Express server lets us inject report-specific `<meta property="og:*">` tags into the HTML and serve a dynamic `1200x630` PNG card from `/api/og/:id.png`, while keeping API keys off the browser.

4. **SVG-to-PNG cards via `@resvg/resvg-js` instead of headless Chromium**
   X, Slack, and LinkedIn reject `.svg` files for Open Graph images. Converting a small SVG template to a `1200x630` PNG with `@resvg/resvg-js` takes around 15ms and avoids shipping a 300MB Puppeteer/Chromium setup.

5. **Atomic JSON file storage with a clean repository interface**
   `server/storage.js` writes to a temp file and renames it into `data/store.json`, keeping PII-free public reports separate from private lead records. Anyone cloning the repo can run the whole app with zero database setup, and moving to Postgres later only touches `server/storage.js` (covered in `ARCHITECTURE.md`).

