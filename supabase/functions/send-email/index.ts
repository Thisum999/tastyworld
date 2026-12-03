/* ============================================================
   Tasty World — send-email
   A Supabase Edge Function that emails your registered readers.
   It runs on Supabase's servers, so the Resend API key never reaches
   a browser.

   Called by the admin console:
     kind: "new-recipe"  → readers with notify_new_recipes = true
     kind: "promotion"   → readers by audience choice

   Required secrets (Supabase → Project Settings → Edge Functions → Secrets):
     RESEND_API_KEY   from resend.com → API Keys
     MAIL_FROM        e.g. "Tasty World <hello@yourdomain.com>"
     SITE_URL         e.g. https://tastyworld.com   (used for links + unsubscribe)

   Deploy:  supabase functions deploy send-email
   Or paste this file into Dashboard → Edge Functions → Create function.
   ============================================================ */

import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Payload = {
  kind?: "new-recipe" | "promotion";
  audience?: "all" | "promotions" | "recipes";
  subject?: string;
  heading?: string;
  message?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  brand?: string;
  test?: string;
};

const MAX_PER_RUN = 200;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function esc(value: unknown) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function paragraphs(text: string) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p style="margin:0 0 16px;line-height:1.65;color:#322c24">${esc(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function template(opts: {
  brand: string;
  heading: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  siteUrl: string;
  unsubscribeUrl: string;
}) {
  const cta = opts.ctaLabel && opts.ctaUrl
    ? `<p style="margin:26px 0 6px"><a href="${esc(opts.ctaUrl)}" style="display:inline-block;background:#f5c531;color:#100d0a;font-weight:700;text-decoration:none;padding:14px 26px;border-radius:999px">${esc(opts.ctaLabel)}</a></p>`
    : "";
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#f6efe2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6efe2;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e7dcc7">
        <tr><td style="background:#123a29;padding:20px 28px">
          <span style="font-family:Georgia,serif;font-size:20px;color:#fdfaf4;letter-spacing:-.01em">${esc(opts.brand)}</span>
        </td></tr>
        <tr><td style="padding:30px 28px 8px">
          <h1 style="margin:0 0 18px;font-family:Georgia,serif;font-size:26px;line-height:1.2;color:#100d0a">${esc(opts.heading)}</h1>
          ${paragraphs(opts.message)}
          ${cta}
        </td></tr>
        <tr><td style="padding:10px 28px 30px">
          <p style="margin:0;font-size:12px;line-height:1.6;color:#6f675b">
            You are getting this because you have a ${esc(opts.brand)} account and asked for recipe emails.
            <a href="${esc(opts.unsubscribeUrl)}" style="color:#6f675b">Unsubscribe in one click</a> ·
            <a href="${esc(opts.siteUrl)}" style="color:#6f675b">Visit the site</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const resendKey = Deno.env.get("RESEND_API_KEY") || "";
  const from = Deno.env.get("MAIL_FROM") || "";
  const siteUrl = (Deno.env.get("SITE_URL") || "").replace(/\/+$/, "");

  if (!resendKey || !from) {
    return json({
      error: "Email is not configured yet. Add RESEND_API_KEY and MAIL_FROM to this function's secrets, then try again.",
    }, 503);
  }

  // ---- who is calling? only a signed-in admin may send ----
  const authorization = req.headers.get("Authorization") || "";
  if (!authorization) return json({ error: "Sign in first." }, 401);

  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  const user = userData && userData.user;
  if (userError || !user || !user.email) return json({ error: "Sign in first." }, 401);

  // is_site_admin() reads the JWT of the caller, so this asks the database
  // the same question the row-level policies ask.
  const { data: isAdmin, error: adminError } = await asUser.rpc("is_site_admin");
  if (adminError) return json({ error: "Could not check admin access: " + adminError.message }, 500);
  if (isAdmin !== true) return json({ error: "This account is not a site admin." }, 403);

  // Service role: used only to read the subscriber list and write the log.
  const db = createClient(url, serviceKey);

  let payload: Payload = {};
  try {
    payload = (await req.json()) as Payload;
  } catch {
    return json({ error: "Send a JSON body." }, 400);
  }

  const subject = String(payload.subject || "").trim().slice(0, 180);
  const heading = String(payload.heading || subject).trim().slice(0, 180);
  const message = String(payload.message || "").trim().slice(0, 8000);
  const brand = String(payload.brand || "Tasty World").slice(0, 60);
  const kind = payload.kind === "new-recipe" ? "new-recipe" : "promotion";
  const audience = payload.audience || (kind === "new-recipe" ? "recipes" : "all");
  const ctaUrl = /^https?:\/\//i.test(String(payload.ctaUrl || "")) ? String(payload.ctaUrl) : "";
  const ctaLabel = ctaUrl ? String(payload.ctaLabel || "Read it on the site").slice(0, 60) : "";

  if (!subject || !message) return json({ error: "A subject and a message are required." }, 400);

  // ---- who gets it ----
  type Recipient = { email: string | null; name: string | null; notify_token: string | null };
  let recipients: Recipient[] = [];

  if (payload.test) {
    const address = String(payload.test).trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return json({ error: "That test address is not valid." }, 400);
    recipients = [{ email: address, name: "Test", notify_token: null }];
  } else {
    let query = db
      .from("readers")
      .select("email, name, notify_token")
      .not("email", "is", null)
      .order("created_at", { ascending: true })
      .limit(MAX_PER_RUN);

    if (audience === "promotions") query = query.eq("marketing_opt_in", true);
    else if (audience === "recipes") query = query.eq("notify_new_recipes", true);
    else query = query.or("notify_new_recipes.eq.true,marketing_opt_in.eq.true");

    const { data, error } = await query;
    if (error) return json({ error: "Could not read the subscriber list: " + error.message }, 500);
    recipients = (data || []) as Recipient[];
  }

  recipients = recipients.filter((r) => r.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email));
  if (!recipients.length) return json({ sent: 0, failed: 0, total: 0, note: "Nobody is on that list yet." });

  // ---- send ----
  let sent = 0;
  let failed = 0;
  let lastError = "";

  for (const reader of recipients) {
    const unsubscribeUrl = reader.notify_token && siteUrl
      ? `${siteUrl}/unsubscribe.html?token=${reader.notify_token}`
      : `${siteUrl || ""}/account.html`;

    const html = template({
      brand,
      heading,
      message,
      ctaLabel,
      ctaUrl,
      siteUrl: siteUrl || "",
      unsubscribeUrl,
    });

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [reader.email],
          subject,
          html,
        }),
      });
      if (res.ok) {
        sent += 1;
      } else {
        failed += 1;
        lastError = `${res.status} ${(await res.text()).slice(0, 200)}`;
      }
    } catch (err) {
      failed += 1;
      lastError = err instanceof Error ? err.message : String(err);
    }
    // Resend allows 2 requests a second; stay under it.
    await new Promise((resolve) => setTimeout(resolve, 550));
  }

  try {
    await db.from("email_log").insert({
      kind,
      subject,
      recipients: sent,
      failed,
      status: failed && !sent ? "failed" : failed ? "partial" : "sent",
      detail: lastError.slice(0, 400) || null,
      sent_by: user.email,
    });
  } catch {
    // the log is a convenience; never fail the send because of it
  }

  return json({
    sent,
    failed,
    total: recipients.length,
    capped: recipients.length >= MAX_PER_RUN,
    detail: lastError || undefined,
  });
});
