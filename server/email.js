import { formatCurrency } from '../src/lib/costEngine.js';

function escapeHtml(input) {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendReportEmail(params) {
  const { to, captureType, report, reportUrl, companyName } = params;
  const annualSavings = formatCurrency(report.result.selfServeAnnualSavings);
  const currentMonthly = formatCurrency(report.result.currentMonthlySpend);
  const optimizedMonthly = formatCurrency(report.result.optimizedMonthlySpend);

  const subject =
    captureType === 'price_alert'
      ? 'TokenAudit price-drop alert active for your LLM stack'
      : captureType === 'book_call'
        ? `Your TokenAudit savings report (${annualSavings}/yr) and Meterline call request`
        : `Your TokenAudit LLM Cost Report (${annualSavings}/yr potential savings)`;

  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || 'TokenAudit by Meterline <onboarding@resend.dev>';

  if (!resendApiKey || resendApiKey.toLowerCase() === 'preview') {
    return {
      sent: false,
      mode: 'preview',
      subject,
      reportUrl,
      note: 'Report saved. Add a live RESEND_API_KEY in environment variables to send real emails.',
    };
  }

  const safeUrl = escapeHtml(reportUrl);
  const safeCompany = companyName ? ` for ${escapeHtml(companyName)}` : '';

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 580px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
      <p style="font-size: 13px; color: #475569; margin-bottom: 16px;">TokenAudit by Meterline</p>
      <h1 style="font-size: 24px; margin: 0 0 12px 0;">Your LLM Cost Report${safeCompany}</h1>
      <p style="margin: 0 0 20px 0; color: #334155;">
        Current spend: <strong>${escapeHtml(currentMonthly)}/mo</strong> &rarr;
        Optimized spend: <strong>${escapeHtml(optimizedMonthly)}/mo</strong>
        (<strong>${escapeHtml(annualSavings)}/yr</strong> self-serve savings).
      </p>
      <p style="margin: 0 0 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #047857; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 6px; font-weight: 600;">
          Open Your Shareable Report
        </a>
      </p>
      <p style="font-size: 13px; color: #64748b;">
        Your email and company name are stripped from the public link so you can share it with your team.
      </p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error('[email] Resend API error:', res.status, errBody);
      let detail = '';
      try {
        const parsedErr = JSON.parse(errBody);
        if (parsedErr.message) detail = ` (${parsedErr.message})`;
      } catch {
        // non-JSON error body
      }
      return {
        sent: false,
        mode: 'preview',
        subject,
        reportUrl,
        note: `Report saved. Resend declined delivery${detail}, so you can use your shareable link below.`,
      };
    }

    const data = await res.json();
    return {
      sent: true,
      mode: 'resend',
      messageId: data.id,
      subject,
      reportUrl,
      note: `Report link emailed to ${to} via Resend.`,
    };
  } catch (err) {
    console.error('[email] Failed to call Resend:', err);
    return {
      sent: false,
      mode: 'preview',
      subject,
      reportUrl,
      note: 'Report saved. Email delivery is temporarily unavailable; use your direct link below.',
    };
  }
}
