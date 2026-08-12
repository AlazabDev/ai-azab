// A2A (Agent-to-Agent) gateway for Al Azab AI.
// Endpoint: /functions/v1/a2a-gateway  (public path: https://ai-azab.co/a2a)
import { admin, corsHeaders, json, segments, sha256, verifyApiKey } from "../_shared/gateway.ts";

const AGENT_CARD = {
  protocolVersion: "0.3.0",
  name: "Al Azab AI Gateway",
  description:
    "Agent-to-agent gateway for Al Azab Engineering Services: routes messages between Microsoft Foundry agents (BIM, projects, maintenance, finance, vision).",
  url: "https://ai-azab.co/a2a",
  provider: { organization: "Al Azab Engineering Services", url: "https://ai-azab.co" },
  version: "1.0.0",
  capabilities: { streaming: false, pushNotifications: true, stateTransitionHistory: true },
  defaultInputModes: ["text/plain", "application/json"],
  defaultOutputModes: ["text/plain", "application/json"],
  skills: [
    { id: "route-message", name: "Route message", description: "Deliver a task or message to a peer agent." },
    { id: "poll-inbox", name: "Poll inbox", description: "Fetch undelivered messages addressed to an agent." },
    { id: "ack-message", name: "Acknowledge", description: "Acknowledge a delivered message." },
  ],
};

async function authAgent(req: Request) {
  const token = (req.headers.get("x-agent-token") ?? "").trim();
  if (!token) return null;
  const hash = await sha256(token);
  const { data } = await admin()
    .from("foundry_agents")
    .select("id, agent_id, name, active")
    .eq("token_hash", hash)
    .eq("active", true)
    .maybeSingle();
  if (!data) return null;
  await admin().from("foundry_agents").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id);
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const seg = segments(req, "a2a-gateway");

  if (req.method === "GET") {
    if (seg.includes("agents")) {
      const { data } = await admin()
        .from("foundry_agents")
        .select("agent_id, name, description, capabilities, active, last_seen_at")
        .eq("active", true);
      return json({ agents: data ?? [] });
    }
    return json(AGENT_CARD);
  }

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json();
    const action = String(body.action ?? "");

    // Registration is a control-plane action: requires a gateway API key.
    if (action === "register") {
      const key = await verifyApiKey(req);
      if (!key) return json({ error: "Unauthorized" }, 401);
      const agentId = String(body.agentId ?? "").trim();
      const name = String(body.name ?? agentId).trim();
      if (!agentId) return json({ error: "agentId is required" }, 400);
      const token = `a2a_${crypto.randomUUID().replace(/-/g, "")}`;
      const { error } = await admin().from("foundry_agents").upsert(
        {
          agent_id: agentId,
          name,
          description: body.description ? String(body.description) : null,
          capabilities: body.capabilities ?? [],
          token_hash: await sha256(token),
          active: true,
        },
        { onConflict: "agent_id" },
      );
      if (error) throw error;
      return json({ ok: true, agentId, token, note: "Store this token now — it is not shown again." });
    }

    const agent = await authAgent(req);
    if (!agent) return json({ error: "Unauthorized: missing or invalid x-agent-token" }, 401);

    if (action === "send") {
      const to = String(body.to ?? "").trim();
      if (!to) return json({ error: "to is required" }, 400);
      const { data: peer } = await admin()
        .from("foundry_agents")
        .select("agent_id")
        .eq("agent_id", to)
        .eq("active", true)
        .maybeSingle();
      if (!peer) return json({ error: `Unknown peer agent: ${to}` }, 404);

      const threadId = body.threadId ? String(body.threadId) : crypto.randomUUID();
      const { data, error } = await admin()
        .from("foundry_messages")
        .insert({
          thread_id: threadId,
          from_agent: agent.agent_id,
          to_agent: to,
          role: String(body.role ?? "agent"),
          content: body.content ?? { text: String(body.text ?? "") },
          metadata: body.metadata ?? {},
        })
        .select("id, thread_id, created_at")
        .single();
      if (error) throw error;
      return json({ ok: true, message: data });
    }

    if (action === "poll") {
      const { data, error } = await admin()
        .from("foundry_messages")
        .select("id, thread_id, from_agent, to_agent, role, content, metadata, created_at")
        .eq("to_agent", agent.agent_id)
        .is("delivered_at", null)
        .order("created_at", { ascending: true })
        .limit(50);
      if (error) throw error;
      const ids = (data ?? []).map((m) => m.id);
      if (ids.length) {
        await admin()
          .from("foundry_messages")
          .update({ delivered_at: new Date().toISOString() })
          .in("id", ids);
      }
      return json({ messages: data ?? [] });
    }

    if (action === "ack") {
      const messageId = String(body.messageId ?? "");
      if (!messageId) return json({ error: "messageId is required" }, 400);
      const { error } = await admin()
        .from("foundry_messages")
        .update({ acked_at: new Date().toISOString() })
        .eq("id", messageId)
        .eq("to_agent", agent.agent_id);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "thread") {
      const threadId = String(body.threadId ?? "");
      const { data, error } = await admin()
        .from("foundry_messages")
        .select("id, thread_id, from_agent, to_agent, role, content, created_at, delivered_at, acked_at")
        .eq("thread_id", threadId)
        .or(`from_agent.eq.${agent.agent_id},to_agent.eq.${agent.agent_id}`)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return json({ messages: data ?? [] });
    }

    return json({ error: `Unknown action: ${action}` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("a2a-gateway error:", message);
    return json({ error: message }, 500);
  }
});
