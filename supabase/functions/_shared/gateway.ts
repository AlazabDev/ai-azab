// Shared helpers for the Al Azab AI gateway edge functions (MCP / A2A / API / Webhook).
import { createClient } from "npm:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key, x-agent-token, x-signature, mcp-session-id",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });

export function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

export async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hmacSha256(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function bearer(req: Request): string {
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return (req.headers.get("x-api-key") ?? "").trim();
}

export type ApiKeyRow = { id: string; label: string; scopes: string[] };

/** Validates a gateway API key and returns its record, or null. */
export async function verifyApiKey(req: Request): Promise<ApiKeyRow | null> {
  const raw = bearer(req);
  if (!raw || raw.length < 16) return null;
  const hash = await sha256(raw);
  const db = admin();
  const { data } = await db
    .from("gateway_api_keys")
    .select("id, label, scopes, enabled")
    .eq("key_hash", hash)
    .eq("enabled", true)
    .maybeSingle();
  if (!data) return null;
  await db.from("gateway_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return { id: data.id, label: data.label, scopes: data.scopes ?? [] };
}

/**
 * Authorizes a request as either the internal service role (used by other
 * edge functions, e.g. mcp-server calling mail-agent) or a signed-in
 * Supabase user holding the 'admin' role. Returns null if neither applies.
 */
export async function verifyAdmin(req: Request): Promise<{ actor: string } | null> {
  const token = bearer(req);
  if (!token) return null;

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceKey && timingSafeEqual(token, serviceKey)) return { actor: "service" };

  const db = admin();
  const { data: userData, error: userError } = await db.auth.getUser(token);
  if (userError || !userData?.user) return null;

  const { data: isAdmin, error: roleError } = await db.rpc("has_role", {
    _user_id: userData.user.id,
    _role: "admin",
  });
  if (roleError || !isAdmin) return null;

  return { actor: userData.user.email ?? userData.user.id };
}

/** Segments of the request path after the function name, e.g. /api-gateway/agents -> ["agents"] */
export function segments(req: Request, fnName: string): string[] {
  const path = new URL(req.url).pathname;
  const idx = path.indexOf(fnName);
  const rest = idx === -1 ? path : path.slice(idx + fnName.length);
  return rest.split("/").filter(Boolean);
}

/**
 * Authorizes a request as either:
 *  - the service role key (internal calls, e.g. from mcp-server), or
 *  - a Supabase user session belonging to someone with the 'admin' role.
 * Returns an actor label for logging, or null when unauthorized.
 */
export async function verifyAdmin(req: Request): Promise<{ actor: string } | null> {
  const token = bearer(req);
  if (!token) return null;

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceKey && token === serviceKey) return { actor: "service-role" };

  const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey!, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await db.auth.getUser(token);
  if (userError || !userData?.user) return null;

  const { data: isAdmin } = await db.rpc("has_role", { _user_id: userData.user.id, _role: "admin" });
  if (!isAdmin) return null;
  return { actor: userData.user.email ?? userData.user.id };
}
