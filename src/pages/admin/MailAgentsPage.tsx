import { useEffect, useState } from "react";
import {
  Mail,
  Send,
  Inbox,
  RefreshCw,
  CheckCircle2,
  XCircle,
  LogOut,
  Loader2,
  ServerCog,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchMailboxes,
  fetchMailLog,
  fetchAgentInbox,
  testAgentMailbox,
  sendAgentEmail,
  type Mailbox,
  type MailLogEntry,
  type InboxMessage,
} from "@/lib/mailAgentsApi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

export default function MailAgentsPage() {
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [log, setLog] = useState<MailLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingAgent, setTestingAgent] = useState<string | null>(null);
  const [inboxAgent, setInboxAgent] = useState<Mailbox | null>(null);
  const [inbox, setInbox] = useState<InboxMessage[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [composeAgent, setComposeAgent] = useState<Mailbox | null>(null);
  const [sending, setSending] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");

  async function load() {
    setLoading(true);
    try {
      const [mb, entries] = await Promise.all([fetchMailboxes(), fetchMailLog()]);
      setMailboxes(mb);
      setLog(entries);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load mailboxes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleTest(agentName: string) {
    setTestingAgent(agentName);
    try {
      const result = await testAgentMailbox(agentName);
      if (result.ok) {
        toast.success(`${agentName}: connection verified`);
      } else {
        toast.error(result.error ?? "Connection failed");
      }
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test failed");
    } finally {
      setTestingAgent(null);
    }
  }

  async function openInbox(mailbox: Mailbox) {
    setInboxAgent(mailbox);
    setInboxLoading(true);
    setInbox([]);
    try {
      const messages = await fetchAgentInbox(mailbox.agent_name);
      setInbox(messages);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load inbox");
    } finally {
      setInboxLoading(false);
    }
  }

  function openCompose(mailbox: Mailbox) {
    setComposeAgent(mailbox);
    setComposeTo("");
    setComposeSubject("");
    setComposeBody("");
  }

  async function handleSend() {
    if (!composeAgent) return;
    setSending(true);
    try {
      await sendAgentEmail({
        agent: composeAgent.agent_name,
        to: composeTo,
        subject: composeSubject,
        text: composeBody,
      });
      toast.success("Message sent");
      setComposeAgent(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    window.location.href = "/admin/login";
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-4 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ServerCog className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Agent Mailboxes</h1>
              <p className="text-sm text-muted-foreground">Migadu SMTP / IMAP — one inbox per AI agent</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span className="ml-2">Refresh</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="ml-2">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 flex flex-col gap-8">
        <section aria-labelledby="mailboxes-heading" className="flex flex-col gap-4">
          <h2 id="mailboxes-heading" className="text-base font-semibold text-foreground">
            Agents ({mailboxes.length})
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {mailboxes.map((mailbox) => (
                <Card key={mailbox.agent_name} className="border-border">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground text-sm truncate">{mailbox.display_name}</p>
                          <p className="text-xs text-muted-foreground truncate">{mailbox.email}</p>
                        </div>
                      </div>
                      {mailbox.last_status === "ok" && (
                        <Badge variant="secondary" className="gap-1 shrink-0">
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                          OK
                        </Badge>
                      )}
                      {mailbox.last_status === "error" && (
                        <Badge variant="destructive" className="gap-1 shrink-0">
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                          Error
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    {mailbox.last_error && (
                      <p className="text-xs text-destructive line-clamp-2">{mailbox.last_error}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTest(mailbox.agent_name)}
                        disabled={testingAgent === mailbox.agent_name}
                      >
                        {testingAgent === mailbox.agent_name ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span className="ml-1.5">Test</span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openInbox(mailbox)}>
                        <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="ml-1.5">Inbox</span>
                      </Button>
                      <Button size="sm" onClick={() => openCompose(mailbox)}>
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="ml-1.5">Send</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="log-heading" className="flex flex-col gap-4">
          <h2 id="log-heading" className="text-base font-semibold text-foreground">
            Recent activity
          </h2>
          <Card className="border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {log.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        No activity yet
                      </TableCell>
                    </TableRow>
                  )}
                  {log.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="font-medium">{entry.agent_name}</TableCell>
                      <TableCell className="capitalize">{entry.direction}</TableCell>
                      <TableCell className="truncate max-w-[160px]">{entry.to_addr ?? "—"}</TableCell>
                      <TableCell className="truncate max-w-[220px]">{entry.subject ?? "—"}</TableCell>
                      <TableCell>
                        {entry.status === "ok" ? (
                          <Badge variant="secondary">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Error</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                        {new Date(entry.created_at).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Inbox dialog */}
      <Dialog open={!!inboxAgent} onOpenChange={(open) => !open && setInboxAgent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{inboxAgent?.display_name} — Inbox</DialogTitle>
          </DialogHeader>
          {inboxLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
            </div>
          ) : inbox.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No messages found</p>
          ) : (
            <ul className="flex flex-col gap-3 max-h-96 overflow-y-auto">
              {inbox.map((msg) => (
                <li key={msg.seq} className="border border-border rounded-md p-3">
                  <p className="text-sm font-medium text-foreground truncate">{msg.subject}</p>
                  <p className="text-xs text-muted-foreground truncate">{msg.from}</p>
                  <p className="text-xs text-muted-foreground">{msg.date}</p>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      {/* Compose dialog */}
      <Dialog open={!!composeAgent} onOpenChange={(open) => !open && setComposeAgent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Send as {composeAgent?.display_name}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="compose-to">To</Label>
              <Input
                id="compose-to"
                type="email"
                value={composeTo}
                onChange={(e) => setComposeTo(e.target.value)}
                placeholder="recipient@example.com"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="compose-subject">Subject</Label>
              <Input
                id="compose-subject"
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="compose-body">Message</Label>
              <Textarea
                id="compose-body"
                rows={6}
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
              />
            </div>
            <Button onClick={handleSend} disabled={sending || !composeTo || !composeSubject}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : "Send"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
