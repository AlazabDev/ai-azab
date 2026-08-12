// Webhook receiver for Al Azab AI.
// Endpoint: /functions/v1/webhook-receiver/<slug>  (public path: https://ai-azab.co/webhook/<slug>)
import { admin, corsHeaders, hmacSha256, json, segments, timingSafeEqual } from "../_shared/gateway.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const seg = segments(req, "webhook-receiver");
  const slug = seg[0] ?? "";
  const db = admin();

  if (req.method === "GET") {
    return json({ name: "Al Azab webhook receiver", usage: "POST /webhook/<slug> with an x-signature HMAC-SHA256 header." });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!slug) return json({ error: "Missing webhook slug: POST /webhook/<slug>" }, 400);

  const { data: endpoint } = await db
    .from("webhook_endpoints")
    .select("id, slug, secret, forward_url, enabled")
    .eq("slug", slug)
    .maybeSingle();
  if (!endpoint || !endpoint.enabled) return json({ error: "Unknown or disabled webhook endpoint" }, 404);

  const raw = await req.text();
  if (raw.length > 200_000) return json({ error: "Payload too large" }, 413);

  const provided = (req.headers.get("x-signature") ?? req.headers.get("x-hub-signature-256") ?? "")
    .replace(/^sha256=/i, "")
    .trim();
  const expected = await hmacSha256(endpoint.secret, raw);
  const valid = provided.length > 0 && timingSafeEqual(provided.toLowerCase(), expected);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    payload = { raw };
  }

  const headers: Record<string, string> = {};
  for (const [k, v] of req.headers.entries()) {
    if (["authorization", "apikey", "cookie", "x-signature"].includes(k.toLowerCase())) continue;
    headers[k] = v;
  }

  let status = valid ? "received" : "rejected";
  let error: string | null = valid ? null : "Invalid or missing signature";

  if (valid && endpoint.forward_url) {
    try {
      const res = await fetch(endpoint.forward_url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-alazab-webhook": slug },
        body: raw,
      });
      status = res.ok ? "forwarded" : "forward_failed";
      if (!res.ok) error = `Forward failed [${res.status}]`;
    } catch (err) {
      status = "forward_failed";
      error = err instanceof Error ? err.message : String(err);
    }
  }

  await db.from("webhook_events").insert({
    slug,
    source: req.headers.get("user-agent") ?? null,
    headers,
    payload: payload as Record<string, unknown>,
    signature_valid: valid,
    status,
    error,
  });

  if (!valid) return json({ error: "Invalid signature" }, 401);
  return json({ ok: true, status });
});
