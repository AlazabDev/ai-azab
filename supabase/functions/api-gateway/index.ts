// Public REST API gateway for Al Azab AI.
// Endpoint: /functions/v1/api-gateway/<resource>  (public path: https://ai-azab.co/api/<resource>)
import { admin, corsHeaders, json, segments, verifyApiKey } from "../_shared/gateway.ts";

const INDEX = {
  name: "Al Azab AI API",
  version: "1.0.0",
  auth: "Bearer <api key> or x-api-key header",
  resources: {
    "GET /api/health": "Service health.",
    "GET /api/agents": "Foundry agents catalog.",
    "GET /api/models": "Foundry model deployments.",
    "GET /api/tools": "Foundry / MCP tools catalog.",
    "GET /api/mcp/tools": "Tools exposed on the MCP endpoint.",
    "POST /api/chat": "Ask AzaBot. Body: { message: string }.",
    "POST /api/leads": "Create a lead. Body: { name, email, phone?, project_type?, message? }.",
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const seg = segments(req, "api-gateway");
  const resource = seg.join("/");
  const db = admin();

  try {
    if (!resource) return json(INDEX);
    if (resource === "health") return json({ status: "ok", time: new Date().toISOString() });

    const key = await verifyApiKey(req);
    if (!key) return json({ error: "Unauthorized: provide a valid Al Azab API key." }, 401);

    const canWrite = key.scopes.includes("api:write") || key.scopes.includes("*");

    if (req.method === "GET" && (resource === "agents" || resource === "models" || resource === "tools")) {
      const kind = resource.slice(0, -1);
      const { data, error } = await db
        .from("foundry_catalog")
        .select("name, project, status, version, endpoint, meta")
        .eq("kind", kind)
        .order("name");
      if (error) throw error;
      return json({ [resource]: data ?? [] });
    }

    if (req.method === "GET" && resource === "mcp/tools") {
      const { data, error } = await db
        .from("mcp_tools")
        .select("name, description, input_schema")
        .eq("enabled", true)
        .order("name");
      if (error) throw error;
      return json({ tools: data ?? [] });
    }

    if (req.method === "POST" && resource === "chat") {
      if (!canWrite) return json({ error: "Forbidden: api:write scope required." }, 403);
      const body = await req.json();
      const message = String(body.message ?? "").trim();
      if (!message) return json({ error: "message is required" }, 400);
      if (message.length > 4000) return json({ error: "message too long" }, 400);
      const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/azabot-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ action: "mcpAsk", sessionId: `api-${key.id}`, message }),
      });
      const text = await res.text();
      if (!res.ok) return json({ error: `Upstream error [${res.status}]`, detail: text.slice(0, 400) }, 502);
      return json(JSON.parse(text));
    }

    if (req.method === "POST" && resource === "leads") {
      if (!canWrite) return json({ error: "Forbidden: api:write scope required." }, 403);
      const body = await req.json();
      const payload = {
        name: String(body.name ?? "").slice(0, 120),
        email: String(body.email ?? "").slice(0, 160),
        phone: body.phone ? String(body.phone).slice(0, 40) : null,
        project_type: body.project_type ? String(body.project_type).slice(0, 80) : null,
        message: body.message ? String(body.message).slice(0, 2000) : null,
        lang: body.lang === "ar" ? "ar" : "en",
      };
      if (!payload.name || !payload.email.includes("@")) {
        return json({ error: "name and a valid email are required" }, 400);
      }
      const { error } = await db.from("leads").insert(payload);
      if (error) throw error;
      return json({ ok: true }, 201);
    }

    return json({ error: `Unknown resource: ${req.method} /${resource}` }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("api-gateway error:", message);
    return json({ error: message }, 500);
  }
});
