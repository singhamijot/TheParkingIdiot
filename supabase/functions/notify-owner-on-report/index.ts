/**
 * Supabase Edge Function: notify car owner when a row is inserted into public.reports.
 *
 * Deploy:
 *   supabase secrets set REPORT_WEBHOOK_SECRET="$(openssl rand -hex 24)"
 *   supabase secrets set SUPABASE_SERVICE_ROLE_KEY="<from Project Settings → API>"
 *   supabase secrets set EXPO_ACCESS_TOKEN=""   # optional; required for some Expo projects
 *   supabase functions deploy notify-owner-on-report --no-verify-jwt
 *
 * Trigger on INSERT (pick one):
 *   A) Dashboard → Integrations → Database Webhooks
 *      Table: reports, Events: INSERT
 *      URL: https://<project-ref>.supabase.co/functions/v1/notify-owner-on-report
 *      HTTP Headers: x-webhook-secret = <same value as REPORT_WEBHOOK_SECRET>
 *
 *   B) Postgres trigger + pg_net (advanced): POST from trigger to the same URL with the same header.
 *
 * Payload (Database Webhooks): { type, table, schema, record, old_record }
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type ReportRecord = {
  id?: string;
  target_plate?: string | null;
  target_car_id?: string | null;
  reporter_id?: string | null;
  offence_type?: string | null;
  message?: string | null;
  is_ghost?: boolean | null;
};

function normalizePlate(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function plateVariants(raw: string): string[] {
  const t = raw.trim();
  const n = normalizePlate(t);
  return Array.from(new Set([t, n].filter(Boolean)));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const webhookSecret = Deno.env.get("REPORT_WEBHOOK_SECRET");
  const incoming = req.headers.get("x-webhook-secret") ?? "";
  if (!webhookSecret || incoming !== webhookSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const record =
    typeof body === "object" &&
    body !== null &&
    "record" in body &&
    typeof (body as { record: unknown }).record === "object"
      ? (body as { record: ReportRecord }).record
      : (body as ReportRecord);

  const plateRaw = record.target_plate?.trim();
  if (!plateRaw) {
    return new Response(JSON.stringify({ ok: true, skipped: "no plate" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const variants = plateVariants(plateRaw);
  const { data: cars, error: carsErr } = await admin
    .from("cars")
    .select("user_id")
    .in("plate", variants);

  if (carsErr) {
    console.error("[notify-owner-on-report] cars:", carsErr);
    return new Response(JSON.stringify({ error: carsErr.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ownerIds = Array.from(
    new Set(
      (cars ?? [])
        .map((c: { user_id: string }) => c.user_id)
        .filter(Boolean),
    ),
  );

  const reporterId = record.reporter_id ?? null;
  const recipients = ownerIds.filter((id) => id !== reporterId);

  if (recipients.length === 0) {
    return new Response(JSON.stringify({ ok: true, skipped: "no owner token" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { data: tokens, error: tokErr } = await admin
    .from("push_tokens")
    .select("expo_push_token")
    .in("user_id", recipients);

  if (tokErr) {
    console.error("[notify-owner-on-report] push_tokens:", tokErr);
    return new Response(JSON.stringify({ error: tokErr.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const expoTokens = Array.from(
    new Set(
      (tokens ?? [])
        .map((t: { expo_push_token: string }) => t.expo_push_token)
        .filter(Boolean),
    ),
  );

  if (expoTokens.length === 0) {
    return new Response(JSON.stringify({ ok: true, skipped: "no push tokens" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const title = "Parking reported";
  const bodyText =
    `Your vehicle (${plateRaw}) was reported. Open the app to view your inbox.`;

  const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "Content-Type": "application/json",
  };
  if (expoAccessToken) {
    headers.Authorization = `Bearer ${expoAccessToken}`;
  }

  const messages = expoTokens.map((to) => ({
    to,
    title,
    body: bodyText,
    sound: "default",
    priority: "high",
    data: {
      reportId: record.id ?? null,
      kind: "report_received",
    },
  }));

  const expoRes = await fetch(EXPO_PUSH_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(messages),
  });

  const expoJson = await expoRes.json().catch(() => ({}));
  if (!expoRes.ok) {
    console.error("[notify-owner-on-report] Expo:", expoRes.status, expoJson);
    return new Response(
      JSON.stringify({ error: "Expo push failed", detail: expoJson }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({ ok: true, sent: expoTokens.length, expo: expoJson }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
