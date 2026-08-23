import { supabase } from "@/integrations/supabase/client";

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mail-agent`;

export type Mailbox = {
  agent_name: string;
  display_name: string;
  email: string;
  smtp_host: string;
  smtp_port: number;
  imap_host: string;
  imap_port: number;
  enabled: boolean;
  last_checked_at: string | null;
  last_status: string | null;
  last_error: string | null;
};

export type MailLogEntry = {
  id: string;
  agent_name: string;
  direction: "outbound" | "inbound" | "test";
  from_addr: string | null;
  to_addr: string | null;
  subject: string | null;
  status: "ok" | "error";
  error: string | null;
  created_at: string;
};

export type InboxMessage = {
  seq: number;
  uid: number | null;
  from: string;
  subject: string;
  date: string;
  flags: string[];
};

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("No active session. Please sign in again.");
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}

async function handle<T>(res: Response): Promise<T> {
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(text || `Request failed with status ${res.status}`);
  }
  if (!res.ok) {
    const message = (parsed as { error?: string })?.error ?? `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return parsed as T;
}

export async function fetchMailboxes(): Promise<Mailbox[]> {
  const headers = await authHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/mailboxes`, { headers });
  const data = await handle<{ mailboxes: Mailbox[] }>(res);
  return data.mailboxes;
}

export async function fetchMailLog(): Promise<MailLogEntry[]> {
  const headers = await authHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/log`, { headers });
  const data = await handle<{ log: MailLogEntry[] }>(res);
  return data.log;
}

export async function testAgentMailbox(agent: string): Promise<{ ok: boolean; error?: string }> {
  const headers = await authHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/test`, {
    method: "POST",
    headers,
    body: JSON.stringify({ agent }),
  });
  return handle(res);
}

export async function sendAgentEmail(input: {
  agent: string;
  to: string;
  subject: string;
  text?: string;
}): Promise<{ ok: boolean; messageId: string }> {
  const headers = await authHeaders();
  const res = await fetch(`${FUNCTIONS_URL}/send`, {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });
  return handle(res);
}

export async function fetchAgentInbox(agent: string, limit = 20): Promise<InboxMessage[]> {
  const headers = await authHeaders();
  const url = new URL(`${FUNCTIONS_URL}/inbox`);
  url.searchParams.set("agent", agent);
  url.searchParams.set("limit", String(limit));
  const res = await fetch(url.toString(), { headers });
  const data = await handle<{ messages: InboxMessage[] }>(res);
  return data.messages;
}
