// LUMEN — delivers due rows of public.email_notifications through Resend.
//
// Woken by public.dispatch_email_notifications() (pg_cron job
// 'lumen-intern-automation' + pg_net, and right after admin decisions) with
// `Authorization: Bearer <EMAIL_CRON_SECRET>`. Deploy with --no-verify-jwt:
// the shared secret is the authentication, not a user JWT.
//
// What is sent and when is decided in the database; this function only claims
// due rows, renders them (Georgian, UTF-8, responsive HTML + plain text),
// sends them and records the outcome. A row becomes 'sent' only after Resend
// accepted it. Secrets stay on the server:
//   RESEND_API_KEY      Resend API key
//   EMAIL_FROM          e.g. "LUMEN <team@your-domain.ge>" (domain verified in Resend)
//   EMAIL_CRON_SECRET   same value as the Vault secret lumen_email_cron_secret
//   APP_URL             e.g. https://staff.lumen.ge (for the button in the email)
//   EMAIL_REPLY_TO      optional
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from "npm:@supabase/supabase-js@2"

type Details = {
  heading?: string
  facts?: [string, string][]
  progress?: { value: number; max: number }
  cta?: { label: string; path: string } | null
}

type EmailRow = {
  id: string
  recipient_email: string
  subject: string
  body: string
  details: Details | null
}

type SendResult = { ok: true; id: string | null } | { ok: false; error: string; permanent: boolean }

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? ""
const EMAIL_FROM = Deno.env.get("EMAIL_FROM") ?? ""
const EMAIL_REPLY_TO = Deno.env.get("EMAIL_REPLY_TO") ?? ""
const CRON_SECRET = Deno.env.get("EMAIL_CRON_SECRET") ?? ""
const APP_URL = (Deno.env.get("APP_URL") ?? "").replace(/\/+$/, "")
// Overridable only so the function can be exercised against a local mock.
const RESEND_URL = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails"

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const TIME_BUDGET_MS = 40_000
// Resend's default limit is a few requests per second per team.
const SEND_SPACING_MS = 550

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } })

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function safeEqual(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const esc = (s: unknown) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")

const FONT = "'Noto Sans Georgian','BPG Arial','Segoe UI',Roboto,Helvetica,Arial,sans-serif"

/** Table-based, inline-styled HTML: renders in Gmail, Outlook and on phones. */
export function renderHtml(email: EmailRow) {
  const d = email.details ?? {}
  const paragraphs = email.body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replaceAll("\n", "<br>")}</p>`)
    .join("")

  const facts = d.facts?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border:1px solid #dbe7ef;border-radius:12px;border-collapse:separate;overflow:hidden">
${d.facts
  .map(
    ([label, value], i) =>
      `<tr><td style="padding:10px 14px;font-size:13px;color:#475569;${i ? "border-top:1px solid #e8f0f5;" : ""}">${esc(label)}</td>` +
      `<td align="right" style="padding:10px 14px;font-size:14px;font-weight:600;color:#0f172a;${i ? "border-top:1px solid #e8f0f5;" : ""}">${esc(value)}</td></tr>`,
  )
  .join("\n")}
</table>`
    : ""

  const pct = d.progress && d.progress.max > 0 ? Math.max(0, Math.min(100, Math.round((d.progress.value / d.progress.max) * 100))) : null
  const progress =
    pct === null
      ? ""
      : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr>
<td style="background:#e6f0f6;border-radius:999px;height:10px;line-height:10px;font-size:0">
<div style="width:${pct}%;background:#0284c7;border-radius:999px;height:10px;line-height:10px;font-size:0">&nbsp;</div></td>
<td width="56" align="right" style="font-size:13px;font-weight:600;color:#0369a1">${esc(d.progress!.value)}/${esc(d.progress!.max)}</td></tr></table>`

  const cta =
    d.cta && APP_URL
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 4px"><tr><td style="border-radius:10px;background:#0369a1">
<a href="${esc(APP_URL + d.cta.path)}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px">${esc(d.cta.label)}</a>
</td></tr></table>`
      : ""

  return `<!doctype html>
<html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(email.subject)}</title></head>
<body style="margin:0;padding:0;background:#f1f6fa;-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f6fa"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #dbe7ef;border-radius:16px;font-family:${FONT};color:#0f172a">
<tr><td style="padding:22px 28px;background:#0c4a6e;border-radius:16px 16px 0 0">
<span style="font-size:13px;letter-spacing:.28em;font-weight:700;color:#e0f2fe">LUMEN</span></td></tr>
<tr><td style="padding:26px 28px 8px;font-size:15px;line-height:1.6">
${d.heading ? `<h1 style="margin:0 0 16px;font-size:20px;line-height:1.35;color:#0c4a6e">${esc(d.heading)}</h1>` : ""}
${paragraphs}
${progress}
${facts}
${cta}
</td></tr>
<tr><td style="padding:16px 28px 24px;font-size:12px;line-height:1.5;color:#64748b;border-top:1px solid #e8f0f5">
LUMEN-ის გუნდი · ავტომატური შეტყობინება LUMEN STAFF პლატფორმიდან.</td></tr>
</table></td></tr></table></body></html>`
}

export function renderText(email: EmailRow) {
  const d = email.details ?? {}
  const facts = d.facts?.length ? "\n\n" + d.facts.map(([k, v]) => `${k}: ${v}`).join("\n") : ""
  const cta = d.cta && APP_URL ? `\n\n${d.cta.label}: ${APP_URL}${d.cta.path}` : ""
  return `${email.body}${facts}${cta}\n\n— LUMEN-ის გუნდი`
}

/** 4xx other than timeout / conflict / rate limit won't succeed on retry. */
const isPermanent = (status: number) => status >= 400 && status < 500 && ![408, 409, 429].includes(status)

async function send(email: EmailRow): Promise<SendResult> {
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json; charset=utf-8",
        // Same row -> same key: a retry can never deliver a second copy.
        "Idempotency-Key": `lumen-email-${email.id}`,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [email.recipient_email],
        subject: email.subject,
        text: renderText(email),
        html: renderHtml(email),
        ...(EMAIL_REPLY_TO ? { reply_to: EMAIL_REPLY_TO } : {}),
      }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      return {
        ok: false,
        permanent: isPermanent(response.status),
        error: `Resend ${response.status}: ${payload?.message ?? response.statusText}`,
      }
    }
    return { ok: true, id: payload?.id ?? null }
  } catch (err) {
    // Network error / timeout: retryable.
    return { ok: false, permanent: false, error: err instanceof Error ? err.message : String(err) }
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!CRON_SECRET || !safeEqual(token, CRON_SECRET)) return json({ error: "Unauthorized" }, 401)

  // Check configuration before claiming anything, so nothing is marked as attempted.
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    return json({ error: "RESEND_API_KEY and EMAIL_FROM must be set as Edge Function secrets" }, 500)
  }

  const started = Date.now()
  let sent = 0
  let failed = 0

  while (Date.now() - started < TIME_BUDGET_MS) {
    const { data, error } = await supabase.rpc("claim_email_notifications", { p_limit: 20 })
    if (error) return json({ error: `claim failed: ${error.message}`, sent, failed }, 500)
    const batch = (data ?? []) as EmailRow[]
    if (!batch.length) break

    for (const email of batch) {
      const result = await send(email)
      const { error: logError } = await supabase.rpc("complete_email_notification", {
        p_id: email.id,
        p_sent: result.ok,
        p_provider_id: result.ok ? result.id : null,
        p_error: result.ok ? null : result.error,
        p_permanent: result.ok ? false : result.permanent,
      })
      if (logError) console.error("complete_email_notification", email.id, logError.message)
      if (result.ok) sent++
      else {
        failed++
        console.error("send failed", email.id, result.error)
      }
      await sleep(SEND_SPACING_MS)
    }
  }

  return json({ sent, failed })
})
