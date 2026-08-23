// Shared SMTP/IMAP helpers for per-agent Migadu mailboxes.
// Used by the mail-agent edge function and (indirectly) by mcp-server tools.
import { SMTPClient } from "npm:denomailer@1.6.0";
import { admin } from "./gateway.ts";

export type Mailbox = {
  agent_name: string;
  display_name: string;
  email: string;
  smtp_host: string;
  smtp_port: number;
  imap_host: string;
  imap_port: number;
  enabled: boolean;
};

/** Default password convention: "{agent_name}@202555" (shared 202555 suffix across all agents). */
function defaultPassword(agentName: string): string {
  return `${agentName}@202555`;
}

export async function getMailbox(agentName: string): Promise<Mailbox | null> {
  const db = admin();
  const { data, error } = await db
    .from("agent_mailboxes")
    .select("agent_name, display_name, email, smtp_host, smtp_port, imap_host, imap_port, enabled")
    .eq("agent_name", agentName)
    .maybeSingle();
  if (error) throw error;
  return (data as Mailbox) ?? null;
}

export async function listMailboxes(): Promise<Mailbox[]> {
  const db = admin();
  const { data, error } = await db
    .from("agent_mailboxes")
    .select("agent_name, display_name, email, smtp_host, smtp_port, imap_host, imap_port, enabled")
    .order("agent_name");
  if (error) throw error;
  return (data as Mailbox[]) ?? [];
}

export async function getPassword(agentName: string): Promise<string> {
  const db = admin();
  const { data } = await db
    .from("agent_mailbox_secrets")
    .select("password")
    .eq("agent_name", agentName)
    .maybeSingle();
  return data?.password || defaultPassword(agentName);
}

export async function setPassword(agentName: string, password: string): Promise<void> {
  const db = admin();
  const { error } = await db
    .from("agent_mailbox_secrets")
    .upsert({ agent_name: agentName, password, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function logMail(entry: {
  agent_name: string;
  direction: "outbound" | "inbound" | "test";
  from_addr?: string | null;
  to_addr?: string | null;
  subject?: string | null;
  status: "ok" | "error";
  error?: string | null;
  message_id?: string | null;
  actor?: string | null;
}): Promise<void> {
  const db = admin();
  await db.from("agent_mail_log").insert(entry);
}

export async function updateMailboxStatus(agentName: string, status: "ok" | "error", error?: string): Promise<void> {
  const db = admin();
  await db
    .from("agent_mailboxes")
    .update({ last_checked_at: new Date().toISOString(), last_status: status, last_error: error ?? null })
    .eq("agent_name", agentName);
}

export async function sendAgentMail(
  mailbox: Mailbox,
  opts: { to: string; subject: string; text?: string; html?: string; replyTo?: string },
): Promise<{ messageId: string }> {
  const password = await getPassword(mailbox.agent_name);
  const client = new SMTPClient({
    connection: {
      hostname: mailbox.smtp_host,
      port: mailbox.smtp_port,
      tls: mailbox.smtp_port === 465,
      auth: { username: mailbox.email, password },
    },
  });

  try {
    await client.send({
      from: `${mailbox.display_name} <${mailbox.email}>`,
      to: opts.to,
      replyTo: opts.replyTo,
      subject: opts.subject,
      content: opts.text ?? "",
      html: opts.html,
    });
  } finally {
    await client.close();
  }
  return { messageId: `${Date.now()}.${mailbox.agent_name}@alazab.com` };
}

// ---------------------------------------------------------------------------
// Minimal IMAP4rev1 client (connect, LOGIN, SELECT, FETCH headers, LOGOUT).
// Built directly on Deno.connectTls because there is no lightweight, actively
// maintained IMAP client for Deno's npm-compat layer.
// ---------------------------------------------------------------------------

class ImapConnection {
  private conn: Deno.TlsConn;
  private buf = new Uint8Array(0);
  private tag = 0;

  private constructor(conn: Deno.TlsConn) {
    this.conn = conn;
  }

  static async connect(host: string, port: number): Promise<ImapConnection> {
    const conn = await Deno.connectTls({ hostname: host, port });
    const c = new ImapConnection(conn);
    await c.readLine(); // greeting
    return c;
  }

  private async fill(): Promise<boolean> {
    const chunk = new Uint8Array(4096);
    const n = await this.conn.read(chunk);
    if (n === null) return false;
    const merged = new Uint8Array(this.buf.length + n);
    merged.set(this.buf);
    merged.set(chunk.subarray(0, n), this.buf.length);
    this.buf = merged;
    return true;
  }

  private async readLine(): Promise<string> {
    for (;;) {
      const idx = this.indexOfCRLF();
      if (idx !== -1) {
        const line = new TextDecoder().decode(this.buf.subarray(0, idx));
        this.buf = this.buf.subarray(idx + 2);
        return line;
      }
      if (!(await this.fill())) return "";
    }
  }

  private indexOfCRLF(): number {
    for (let i = 0; i < this.buf.length - 1; i++) {
      if (this.buf[i] === 13 && this.buf[i + 1] === 10) return i;
    }
    return -1;
  }

  private async readExact(n: number): Promise<Uint8Array> {
    while (this.buf.length < n) {
      if (!(await this.fill())) break;
    }
    const out = this.buf.subarray(0, n);
    this.buf = this.buf.subarray(n);
    return out;
  }

  private nextTag(): string {
    this.tag += 1;
    return `A${this.tag}`;
  }

  private async write(command: string): Promise<void> {
    await this.conn.write(new TextEncoder().encode(command + "\r\n"));
  }

  /** Sends a tagged command and collects every response line/literal until the tagged completion. */
  async command(cmd: string): Promise<{ ok: boolean; lines: string[] }> {
    const tag = this.nextTag();
    await this.write(`${tag} ${cmd}`);
    const lines: string[] = [];
    for (;;) {
      const line = await this.readLine();
      if (line.startsWith(`${tag} `)) {
        const ok = /^\S+ OK/i.test(line);
        return { ok, lines };
      }
      // Handle literal blocks like: * 12 FETCH (BODY[...] {123}
      const literalMatch = line.match(/\{(\d+)\}\s*$/);
      if (literalMatch) {
        const size = parseInt(literalMatch[1], 10);
        const data = await this.readExact(size);
        lines.push(line);
        lines.push(new TextDecoder().decode(data));
        // Consume the rest of the current response line (closing paren etc.)
        const rest = await this.readLine();
        lines.push(rest);
        continue;
      }
      lines.push(line);
    }
  }

  async close(): Promise<void> {
    try {
      await this.write(`${this.nextTag()} LOGOUT`);
    } catch {
      // ignore
    }
    try {
      this.conn.close();
    } catch {
      // ignore
    }
  }
}

export type InboxMessage = {
  seq: number;
  uid: number | null;
  from: string;
  subject: string;
  date: string;
  flags: string[];
};

export async function testMailbox(mailbox: Mailbox): Promise<void> {
  const password = await getPassword(mailbox.agent_name);
  const conn = await ImapConnection.connect(mailbox.imap_host, mailbox.imap_port);
  try {
    const login = await conn.command(`LOGIN "${mailbox.email}" "${password.replace(/"/g, '\\"')}"`);
    if (!login.ok) throw new Error("IMAP login failed");
    const select = await conn.command("SELECT INBOX");
    if (!select.ok) throw new Error("IMAP SELECT INBOX failed");
  } finally {
    await conn.close();
  }
}

function parseHeaderField(block: string, field: string): string {
  const re = new RegExp(`^${field}:\\s*(.*)$`, "im");
  const m = block.match(re);
  return m ? m[1].trim() : "";
}

export async function listInbox(mailbox: Mailbox, limit = 20): Promise<InboxMessage[]> {
  const password = await getPassword(mailbox.agent_name);
  const conn = await ImapConnection.connect(mailbox.imap_host, mailbox.imap_port);
  try {
    const login = await conn.command(`LOGIN "${mailbox.email}" "${password.replace(/"/g, '\\"')}"`);
    if (!login.ok) throw new Error("IMAP login failed");

    const select = await conn.command("SELECT INBOX");
    if (!select.ok) throw new Error("IMAP SELECT INBOX failed");
    let exists = 0;
    for (const line of select.lines) {
      const m = line.match(/^\*\s+(\d+)\s+EXISTS/i);
      if (m) exists = parseInt(m[1], 10);
    }
    if (exists === 0) return [];

    const from = Math.max(1, exists - limit + 1);
    const fetch = await conn.command(
      `FETCH ${from}:${exists} (UID FLAGS BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])`,
    );
    if (!fetch.ok) throw new Error("IMAP FETCH failed");

    const messages: InboxMessage[] = [];
    let current: Partial<InboxMessage> & { seq?: number } = {};
    for (const line of fetch.lines) {
      const head = line.match(/^\*\s+(\d+)\s+FETCH/i);
      if (head) {
        if (current.seq) messages.push(current as InboxMessage);
        current = { seq: parseInt(head[1], 10), uid: null, flags: [] };
        const uidM = line.match(/UID\s+(\d+)/i);
        if (uidM) current.uid = parseInt(uidM[1], 10);
        const flagsM = line.match(/FLAGS\s+\(([^)]*)\)/i);
        if (flagsM) current.flags = flagsM[1].split(/\s+/).filter(Boolean);
        continue;
      }
      if (/^\)+\s*$/.test(line)) continue;
      if (line.includes(":") && (line.toLowerCase().includes("from:") || line.toLowerCase().includes("subject:") || line.toLowerCase().includes("date:"))) {
        current.from = current.from || parseHeaderField(line, "From");
        current.subject = current.subject || parseHeaderField(line, "Subject");
        current.date = current.date || parseHeaderField(line, "Date");
      }
    }
    if (current.seq) messages.push(current as InboxMessage);
    return messages.reverse().map((m) => ({
      seq: m.seq!,
      uid: m.uid ?? null,
      from: m.from || "",
      subject: m.subject || "(no subject)",
      date: m.date || "",
      flags: m.flags || [],
    }));
  } finally {
    await conn.close();
  }
}

export async function readMessage(mailbox: Mailbox, uid: number): Promise<{ raw: string }> {
  const password = await getPassword(mailbox.agent_name);
  const conn = await ImapConnection.connect(mailbox.imap_host, mailbox.imap_port);
  try {
    const login = await conn.command(`LOGIN "${mailbox.email}" "${password.replace(/"/g, '\\"')}"`);
    if (!login.ok) throw new Error("IMAP login failed");
    const select = await conn.command("SELECT INBOX");
    if (!select.ok) throw new Error("IMAP SELECT INBOX failed");
    const fetch = await conn.command(`UID FETCH ${uid} (BODY.PEEK[TEXT])`);
    if (!fetch.ok) throw new Error("IMAP UID FETCH failed");
    const bodyLine = fetch.lines.find((l, i) => fetch.lines[i - 1]?.match(/\{\d+\}\s*$/));
    return { raw: bodyLine ?? fetch.lines.join("\n") };
  } finally {
    await conn.close();
  }
}
