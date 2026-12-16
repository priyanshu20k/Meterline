import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { calculateAuditReport, formatCurrency } from './src/lib/costEngine.js';
import {
  LeadCaptureSchema,
  MAX_PLAIN_ENGLISH_LENGTH,
  SaveReportRequestSchema,
} from './src/lib/intakeSchema.js';
import {
  DAILY_CALL_CAP,
  DAILY_SPEND_CAP_USD,
  extractWorkloadFromPlainEnglish,
} from './server/intake.js';
import {
  getDailyIntakeUsage,
  getPublicReport,
  recordDailyIntakeUsage,
  saveLeadRecord,
  savePublicReport,
} from './server/storage.js';
import { sendReportEmail } from './server/email.js';
import { renderReportOgPng, renderReportOgSvg } from './server/ogCard.js';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SAFE_HOST_RE = /^[A-Za-z0-9.-]+(?::\d{1,5})?$/;

function createRateLimiter(maxRequests, windowMs) {
  const hits = new Map();

  return (key) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((ts) => ts > now - windowMs);
    if (recent.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil(((recent[0] ?? now) + windowMs - now) / 1000));
      hits.set(key, recent);
      return { allowed: false, retryAfterSec };
    }
    recent.push(now);
    hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  };
}

const checkIntakePerMin = createRateLimiter(3, 60_000);
const checkIntakePerHour = createRateLimiter(12, 3_600_000);
const checkLeadsPerHour = createRateLimiter(6, 3_600_000);
const checkReportsPerHour = createRateLimiter(30, 3_600_000);

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(`tokenaudit:${ip}`).digest('hex').slice(0, 16);
}

function getBaseUrl(req) {
  if (process.env.APP_URL && /^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?/.test(process.env.APP_URL)) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto = rawProto === 'https' ? 'https' : 'http';
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const host = SAFE_HOST_RE.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function escapeAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectOgMeta(html, meta) {
  const title = escapeAttr(meta.title);
  const desc = escapeAttr(meta.description);
  const img = escapeAttr(meta.ogImageUrl);
  const url = escapeAttr(meta.canonicalUrl);

  const tags = `
    <title>${title}</title>
    <meta name="description" content="${desc}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${img}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${desc}" />
    <meta name="twitter:image" content="${img}" />
    <link rel="canonical" href="${url}" />`;

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta[^>]+name="description"[^>]*>/gi, '')
    .replace(/<meta[^>]+property="og:[^"]+"[^>]*>/gi, '')
    .replace(/<meta[^>]+name="twitter:[^"]+"[^>]*>/gi, '')
    .replace('</head>', `${tags}\n  </head>`);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    const usage = getDailyIntakeUsage();
    const resendKey = process.env.RESEND_API_KEY?.trim() || '';
    res.json({
      ok: true,
      intakeBudgetAvailable:
        usage.estimatedCostUsd < DAILY_SPEND_CAP_USD && usage.calls < DAILY_CALL_CAP,
      emailConfigured: Boolean(resendKey && resendKey.toLowerCase() !== 'preview'),
    });
  });

  app.post('/api/intake', async (req, res) => {
    const ip = getClientIp(req);

    const perMin = checkIntakePerMin(ip);
    if (!perMin.allowed) {
      res.setHeader('Retry-After', String(perMin.retryAfterSec));
      return res.status(429).json({
        error: `Rate limit reached. Wait ${perMin.retryAfterSec}s or use the manual form below.`,
        code: 'RATE_LIMITED',
      });
    }

    const perHour = checkIntakePerHour(ip);
    if (!perHour.allowed) {
      res.setHeader('Retry-After', String(perHour.retryAfterSec));
      return res.status(429).json({
        error: 'Hourly AI intake limit reached for your IP. The manual form below has no limit.',
        code: 'RATE_LIMITED',
      });
    }

    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (description.length < 10) {
      return res.status(400).json({
        error: 'Please enter at least 10 characters describing your LLM workload.',
        code: 'INPUT_TOO_SHORT',
      });
    }
    if (description.length > MAX_PLAIN_ENGLISH_LENGTH) {
      return res.status(400).json({
        error: `Input exceeds maximum length of ${MAX_PLAIN_ENGLISH_LENGTH} characters.`,
        code: 'INPUT_TOO_LONG',
      });
    }

    // Hard daily spend ceiling ($2.50/day, well under the $5/day limit)
    const dailyUsage = getDailyIntakeUsage();
    if (dailyUsage.estimatedCostUsd >= DAILY_SPEND_CAP_USD || dailyUsage.calls >= DAILY_CALL_CAP) {
      return res.status(429).json({
        error:
          'Daily AI intake budget cap reached. You can still configure your workload in the manual form below.',
        code: 'DAILY_BUDGET_CAP_REACHED',
      });
    }

    try {
      const result = await extractWorkloadFromPlainEnglish(description);
      recordDailyIntakeUsage(result.estimatedCostUsd);
      return res.json({ lines: result.lines, latencyMs: result.latencyMs });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown intake error';
      console.error('[api/intake] Extraction error:', message);

      if (message === 'INTAKE_TIMEOUT') {
        return res.status(504).json({
          error:
            'AI intake timed out after 15 seconds. Switched to the manual workload editor so you can continue.',
          code: 'INTAKE_TIMEOUT',
        });
      }
      if (message.startsWith('VALIDATION_FAILED:')) {
        return res.status(422).json({
          error: message.replace('VALIDATION_FAILED:', '').trim(),
          code: 'SCHEMA_VALIDATION_FAILED',
        });
      }
      if (message.includes('GEMINI_API_KEY')) {
        return res.status(503).json({
          error:
            'AI intake is off because GEMINI_API_KEY is not set on the server. Use the manual form below.',
          code: 'AI_UNAVAILABLE',
        });
      }
      return res.status(502).json({
        error:
          'Could not parse your description with AI right now. Enter or edit your workload manually below.',
        code: 'UPSTREAM_ERROR',
      });
    }
  });

  app.post('/api/reports', (req, res) => {
    const rate = checkReportsPerHour(getClientIp(req));
    if (!rate.allowed) {
      return res.status(429).json({ error: 'Too many reports saved from this IP. Try again later.' });
    }

    const parsed = SaveReportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid workload data.',
        details: parsed.error.issues[0]?.message,
      });
    }

    // Recompute totals server-side instead of trusting client-submitted dollar figures
    const auditResult = calculateAuditReport(parsed.data.lines);
    const saved = savePublicReport(parsed.data.lines, auditResult);
    const baseUrl = getBaseUrl(req);

    return res.status(201).json({
      id: saved.id,
      publicUrl: `${baseUrl}/r/${saved.id}`,
      ogImageUrl: `${baseUrl}/api/og/${saved.id}.png`,
      report: saved,
    });
  });

  app.get('/api/reports/:id', (req, res) => {
    const report = getPublicReport(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found.' });
    return res.json(report);
  });

  app.post('/api/leads', async (req, res) => {
    const ip = getClientIp(req);
    const rate = checkLeadsPerHour(ip);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      return res.status(429).json({
        error: 'Too many submissions from this IP. Please wait before trying again.',
      });
    }

    const parsed = LeadCaptureSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid lead submission.',
      });
    }

    const report = getPublicReport(parsed.data.reportId);
    if (!report) {
      return res.status(404).json({
        error: 'Associated report not found. Please calculate your report first.',
      });
    }

    const savedLead = saveLeadRecord(parsed.data, hashIp(ip));
    const publicUrl = `${getBaseUrl(req)}/r/${report.id}`;

    const email = await sendReportEmail({
      to: parsed.data.email,
      captureType: parsed.data.captureType,
      report,
      reportUrl: publicUrl,
      companyName: parsed.data.companyName,
    });

    return res.status(201).json({ ok: true, leadId: savedLead.id, publicUrl, email });
  });

  app.get('/api/og/default.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderReportOgPng(null));
  });

  app.get('/api/og/:id.png', (req, res) => {
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderReportOgPng(getPublicReport(req.params.id)));
  });

  app.get('/api/og/default.svg', (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderReportOgSvg(null));
  });

  app.get('/api/og/:id.svg', (req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(renderReportOgSvg(getPublicReport(req.params.id)));
  });

  app.get('/widget.js', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const script = `(function(){
  var target = document.currentScript;
  var box = document.createElement('div');
  box.style.cssText = 'font-family:system-ui,-apple-system,sans-serif;border:1px solid #e2e8f0;border-radius:10px;padding:18px 20px;background:#ffffff;color:#0f172a;max-width:460px;margin:16px 0;';
  box.innerHTML = '<div style="font-size:12px;color:#475569;margin-bottom:6px;">TokenAudit by Meterline</div>'
    + '<div style="font-size:17px;font-weight:700;margin-bottom:6px;">Check your monthly LLM API spend in 60 seconds</div>'
    + '<div style="font-size:13px;color:#475569;line-height:1.5;margin-bottom:14px;">Compare model downgrades, prompt caching, 24h batch pricing, and routing across 6 providers. Free, no login.</div>'
    + '<a href="${baseUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#047857;color:#fff;text-decoration:none;font-size:13px;font-weight:600;padding:9px 15px;border-radius:6px;">Calculate My LLM Savings &rarr;</a>';
  if (target && target.parentNode) {
    target.parentNode.insertBefore(box, target.nextSibling);
  }
})();`;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(script);
  });

  let vite = null;
  if (!IS_PROD) {
    vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use('/assets', express.static(path.resolve(process.cwd(), 'dist/assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(path.resolve(process.cwd(), 'dist'), { index: false }));
  }

  app.get('/{*splat}', async (req, res, next) => {
    try {
      const htmlPath = IS_PROD
        ? path.resolve(process.cwd(), 'dist', 'index.html')
        : path.resolve(process.cwd(), 'index.html');
      let template = fs.readFileSync(htmlPath, 'utf-8');
      if (vite) {
        template = await vite.transformIndexHtml(req.originalUrl, template);
      }

      const baseUrl = getBaseUrl(req);
      const reportMatch = req.path.match(/^\/r\/([A-Za-z0-9_-]{6,32})$/);
      const report = reportMatch ? getPublicReport(reportMatch[1]) : null;

      if (report) {
        const isEfficient = report.result.savingsTier === 'already_efficient';
        const annualStr = formatCurrency(report.result.selfServeAnnualSavings);
        const currentStr = formatCurrency(report.result.currentMonthlySpend);
        const optimizedStr = formatCurrency(report.result.optimizedMonthlySpend);

        template = injectOgMeta(template, {
          title: isEfficient
            ? `TokenAudit Report: Efficient LLM Stack (${currentStr}/mo)`
            : `Save ${annualStr}/yr on LLM API Spend | TokenAudit Report`,
          description: isEfficient
            ? `Deterministic audit across ${report.workloadLines.length} workloads: current ${currentStr}/mo setup is already well-optimized.`
            : `Cut LLM spend from ${currentStr}/mo to ${optimizedStr}/mo (${Math.round(report.result.savingsPercent)}% reduction) via model right-sizing, prompt caching, batch API, and routing.`,
          ogImageUrl: `${baseUrl}/api/og/${report.id}.png`,
          canonicalUrl: `${baseUrl}/r/${report.id}`,
        });
      } else {
        template = injectOgMeta(template, {
          title: 'TokenAudit by Meterline | Free LLM API Cost Optimizer',
          description:
            'Calculate instant LLM API savings across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Groq using model right-sizing, prompt caching, batch pricing, and routing.',
          ogImageUrl: `${baseUrl}/api/og/default.png`,
          canonicalUrl: `${baseUrl}${req.path === '/' ? '' : req.path}`,
        });
      }

      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(template);
    } catch (err) {
      if (vite && err instanceof Error) vite.ssrFixStacktrace(err);
      next(err);
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[TokenAudit] Server running at http://localhost:${PORT}`);
  });
}

startServer();
