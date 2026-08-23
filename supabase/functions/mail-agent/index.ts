// Per-agent mailbox gateway (Migadu SMTP/IMAP) for Al Azab AI.
// Endpoint: /functions/v1/mail-agent
// Auth: Supabase user JWT with the 'admin' role, or the service role key
// (used internally by mcp-server so agents can send/read mail as tools).
import { admin, corsHeaders, json, segments, verifyAdmin } from "../_shared/gateway.ts";
import { getMailbox, listInbox, listMailboxes, readMessage, sendAgentMail, testMailbox, updateMailboxStatus, logMail } from "../_shared/mailAgents.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const seg = segments(req, "mail-agent");
  const resource = seg[0] ?? "";

  const auth = await verifyAdmin(req);
  if (!auth) return json({ error: "Unauthorized: admin session or service role required." }, 401);

  const db = admin();

  try {
    if (req.method === "GET" && resource === "mailboxes") {
      const mailboxes = await listMailboxes();
      return json({ mailboxes });
    }

    if (req.method === "GET" && resource === "log") {
      const { data, error } = await db
        .from("agent_mail_log")
        .select("id, agent_name, direction, from_addr, to_addr, subject, status, error, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return json({ log: data ?? [] });
    }

    if (req.method === "POST" && resource === "test") {
      const body = await req.json();
      const agentName = String(body.agent ?? "");
      const mailbox = await getMailbox(agentName);
      if (!mailbox) return json({ error: `Unknown agent mailbox: ${agentName}` }, 404);
      try {
        await testMailbox(mailbox);
        await updateMailboxStatus(agentName, "ok");
        await logMail({ agent_name: agentName, direction: "test", status: "ok", actor: auth.actor });
        return json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await updateMailboxStatus(agentName, "error", message);
        await logMail({ agent_name: agentName, direction: "test", status: "error", error: message, actor: auth.actor });
        return json({ ok: false, error: message }, 502);
      }
    }

    if (req.method === "POST" && resource === "send") {
      const body = await req.json();
      const agentName = String(body.agent ?? "");
      const to = String(body.to ?? "").trim();
      const subject = String(body.subject ?? "").slice(0, 200);
      const text = body.text ? String(body.text).slice(0, 20000) : undefined;
      const html = body.html ? String(body.html).slice(0, 40000) : undefined;
      if (!to.includes("@")) return json({ error: "A valid 'to' address is required" }, 400);
      if (!subject) return json({ error: "subject is required" }, 400);

      const mailbox = await getMailbox(agentName);
      if (!mailbox) return json({ error: `Unknown agent mailbox: ${agentName}` }, 404);
      if (!mailbox.enabled) return json({ error: `Mailbox for ${agentName} is disabled` }, 403);

      try {
        const result = await sendAgentMail(mailbox, { to, subject, text, html });
        await logMail({
          agent_name: agentName,
          direction: "outbound",
          from_addr: mailbox.email,
          to_addr: to,
          subject,
          status: "ok",
          message_id: result.messageId,
          actor: auth.actor,
        });
        return json({ ok: true, messageId: result.messageId });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await logMail({
          agent_name: agentName,
          direction: "outbound",
          from_addr: mailbox.email,
          to_addr: to,
          subject,
          status: "error",
          error: message,
          actor: auth.actor,
        });
        return json({ error: message }, 502);
      }
    }

    if (req.method === "GET" && resource === "inbox") {
      const url = new URL(req.url);
      const agentName = url.searchParams.get("agent") ?? "";
      const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") ?? "20", 10) || 20));
      const mailbox = await getMailbox(agentName);
      if (!mailbox) return json({ error: `Unknown agent mailbox: ${agentName}` }, 404);
      try {
        const messages = await listInbox(mailbox, limit);
        return json({ agent: agentName, messages });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return json({ error: message }, 502);
      }
    }

    if (req.method === "GET" && resource === "message") {
      const url = new URL(req.url);
      const agentName = url.searchParams.get("agent") ?? "";
      const uid = parseInt(url.searchParams.get("uid") ?? "", 10);
      if (!uid) return json({ error: "uid is required" }, 400);
      const mailbox = await getMailbox(agentName);
      if (!mailbox) return json({ error: `Unknown agent mailbox: ${agentName}` }, 404);
      try {
        const message = await readMessage(mailbox, uid);
        return json({ agent: agentName, uid, ...message });
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : String(err);
        return json({ error: errMessage }, 502);
      }
    }

    return json({ error: `Unknown resource: ${req.method} /${resource}` }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("mail-agent error:", message);
    return json({ error: message }, 500);
  }
});
