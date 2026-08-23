// MCP (Model Context Protocol) streamable-HTTP server for Al Azab AI.
// Endpoint: /functions/v1/mcp-server  (public path: https://ai-azab.co/mcp)
import { admin, corsHeaders, json, segments, verifyApiKey } from "../_shared/gateway.ts";

const SERVER_INFO = { name: "alazab-mcp", version: "1.0.0", title: "Al Azab AI MCP Server" };
const PROTOCOL_VERSION = "2025-06-18";

type ToolDef = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

const builtinTools: ToolDef[] = [
  {
    name: "list_foundry_agents",
    description: "List the Microsoft Foundry agents registered for Al Azab (name, project, status, version).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "list_foundry_models",
    description: "List the Foundry model deployments available to the Al Azab AI gateway.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "ask_azabot",
    description: "Ask the Al Azab engineering assistant (AzaBot) a question about services, BIM or automation.",
    inputSchema: {
      type: "object",
      properties: { question: { type: "string", description: "The question to ask." } },
      required: ["question"],
      additionalProperties: false,
    },
  },
  {
    name: "create_lead",
    description: "Create a sales lead for Al Azab Engineering Services.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        email: { type: "string" },
        phone: { type: ["string", "null"] },
        project_type: { type: ["string", "null"] },
        message: { type: ["string", "null"] },
      },
      required: ["name", "email"],
      additionalProperties: false,
    },
  },
  {
    name: "send_agent_email",
    description: "Send an email from a named Al Azab agent's own mailbox (e.g. az-agent-backend@alazab.com).",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string", description: "Agent name, e.g. az-agent-backend." },
        to: { type: "string", description: "Recipient email address." },
        subject: { type: "string" },
        text: { type: ["string", "null"], description: "Plain text body." },
        html: { type: ["string", "null"], description: "HTML body." },
      },
      required: ["agent", "to", "subject"],
      additionalProperties: false,
    },
  },
  {
    name: "list_agent_inbox",
    description: "List the most recent messages in a named Al Azab agent's inbox.",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string", description: "Agent name, e.g. az-agent-backend." },
        limit: { type: ["number", "null"], description: "Max messages to return (default 20)." },
      },
      required: ["agent"],
      additionalProperties: false,
    },
  },
  {
    name: "read_agent_email",
    description: "Read the full body of one message (by UID) from a named Al Azab agent's inbox.",
    inputSchema: {
      type: "object",
      properties: {
        agent: { type: "string" },
        uid: { type: "number" },
      },
      required: ["agent", "uid"],
      additionalProperties: false,
    },
  },
];

async function registeredTools(): Promise<ToolDef[]> {
  const { data } = await admin()
    .from("mcp_tools")
    .select("name, description, input_schema")
    .eq("enabled", true);
  return (data ?? []).map((t) => ({
    name: t.name,
    description: t.description ?? "",
    inputSchema: (t.input_schema as Record<string, unknown>) ?? { type: "object", properties: {} },
  }));
}

async function runTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const db = admin();

  if (name === "list_foundry_agents" || name === "list_foundry_models") {
    const kind = name === "list_foundry_agents" ? "agent" : "model";
    const { data, error } = await db
      .from("foundry_catalog")
      .select("name, project, status, version, endpoint")
      .eq("kind", kind)
      .order("name");
    if (error) throw error;
    return data ?? [];
  }

  if (name === "ask_azabot") {
    const question = String(args.question ?? "").trim();
    if (!question) throw new Error("question is required");
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/azabot-chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: JSON.stringify({ action: "mcpAsk", sessionId: `mcp-${crypto.randomUUID()}`, message: question }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`azabot-chat failed [${res.status}]: ${text.slice(0, 300)}`);
    const parsed = JSON.parse(text);
    return { answer: parsed.reply ?? parsed.assistantMessage?.content ?? "" };
  }

  if (name === "create_lead") {
    const payload = {
      name: String(args.name ?? "").slice(0, 120),
      email: String(args.email ?? "").slice(0, 160),
      phone: args.phone ? String(args.phone).slice(0, 40) : null,
      project_type: args.project_type ? String(args.project_type).slice(0, 80) : null,
      message: args.message ? String(args.message).slice(0, 2000) : null,
      lang: "en",
    };
    if (!payload.name || !payload.email.includes("@")) throw new Error("name and a valid email are required");
    const { error } = await db.from("leads").insert(payload);
    if (error) throw error;
    return { ok: true };
  }

  if (name === "send_agent_email" || name === "list_agent_inbox" || name === "read_agent_email") {
    const routes: Record<string, { path: string; method: "GET" | "POST" }> = {
      send_agent_email: { path: "send", method: "POST" },
      list_agent_inbox: { path: "inbox", method: "GET" },
      read_agent_email: { path: "message", method: "GET" },
    };
    const route = routes[name];
    const url = new URL(`${Deno.env.get("SUPABASE_URL")}/functions/v1/mail-agent/${route.path}`);
    if (route.method === "GET") {
      for (const [k, v] of Object.entries(args)) url.searchParams.set(k, String(v));
    }
    const res = await fetch(url.toString(), {
      method: route.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      },
      body: route.method === "GET" ? undefined : JSON.stringify(args),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${name} failed [${res.status}]: ${text.slice(0, 300)}`);
    return JSON.parse(text);
  }

  // Registered HTTP tool proxy.
  const { data: tool } = await db
    .from("mcp_tools")
    .select("name, target_url, http_method, headers, enabled")
    .eq("name", name)
    .eq("enabled", true)
    .maybeSingle();
  if (!tool || !tool.target_url) throw new Error(`Unknown tool: ${name}`);

  const method = (tool.http_method || "POST").toUpperCase();
  const url = new URL(tool.target_url);
  if (method === "GET") {
    for (const [k, v] of Object.entries(args)) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url.toString(), {
    method,
    headers: { "Content-Type": "application/json", ...((tool.headers as Record<string, string>) ?? {}) },
    body: method === "GET" ? undefined : JSON.stringify(args),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Tool ${name} failed [${res.status}]: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}

const rpcResult = (id: unknown, result: unknown) => json({ jsonrpc: "2.0", id, result });
const rpcError = (id: unknown, code: number, message: string) =>
  json({ jsonrpc: "2.0", id, error: { code, message } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const seg = segments(req, "mcp-server");

  // Discovery: GET /mcp-server or /mcp-server/info
  if (req.method === "GET") {
    const tools = [...builtinTools, ...(await registeredTools())];
    return json({
      protocolVersion: PROTOCOL_VERSION,
      serverInfo: SERVER_INFO,
      capabilities: { tools: { listChanged: false } },
      transport: "streamable-http",
      tools: tools.map((t) => ({ name: t.name, description: t.description })),
    });
  }

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (seg.length && seg[0] !== "mcp") { /* tolerate sub-paths */ }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  const id = body.id ?? null;
  const method = String(body.method ?? "");
  const params = (body.params ?? {}) as Record<string, unknown>;

  try {
    if (method === "initialize") {
      return rpcResult(id, {
        protocolVersion: PROTOCOL_VERSION,
        serverInfo: SERVER_INFO,
        capabilities: { tools: { listChanged: false } },
      });
    }

    if (method === "notifications/initialized" || method === "ping") {
      return rpcResult(id, {});
    }

    if (method === "tools/list") {
      const tools = [...builtinTools, ...(await registeredTools())];
      return rpcResult(id, { tools });
    }

    if (method === "tools/call") {
      const key = await verifyApiKey(req);
      if (!key) return rpcError(id, -32001, "Unauthorized: a valid Al Azab API key is required for tools/call.");

      const name = String(params.name ?? "");
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const started = Date.now();
      try {
        const result = await runTool(name, args);
        await admin().from("mcp_call_logs").insert({
          tool_name: name,
          arguments: args,
          result: result as Record<string, unknown>,
          status: "ok",
          duration_ms: Date.now() - started,
          actor: key.label,
        });
        return rpcResult(id, {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
          structuredContent: { result },
          isError: false,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await admin().from("mcp_call_logs").insert({
          tool_name: name,
          arguments: args,
          status: "error",
          error: message,
          duration_ms: Date.now() - started,
          actor: key.label,
        });
        return rpcResult(id, { content: [{ type: "text", text: message }], isError: true });
      }
    }

    return rpcError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("mcp-server error:", message);
    return rpcError(id, -32603, message);
  }
});
