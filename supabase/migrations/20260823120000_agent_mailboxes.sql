-- Per-agent mailboxes (Migadu) so every Al Azab AI agent can send/receive email
-- like a real staff member. Passwords are never stored in this migration file;
-- they live only in agent_mailbox_secrets, which has no policies for
-- authenticated/anon roles (service_role bypasses RLS) and the mail-agent
-- edge function falls back to the documented "{agent_name}@202555" convention
-- whenever no override secret has been set.

CREATE TABLE public.agent_mailboxes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL UNIQUE REFERENCES public.foundry_catalog(name) ON DELETE CASCADE,
  display_name text NOT NULL,
  email text NOT NULL UNIQUE,
  smtp_host text NOT NULL DEFAULT 'smtp.migadu.com',
  smtp_port integer NOT NULL DEFAULT 465,
  imap_host text NOT NULL DEFAULT 'imap.migadu.com',
  imap_port integer NOT NULL DEFAULT 993,
  enabled boolean NOT NULL DEFAULT true,
  last_checked_at timestamptz,
  last_status text,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_mailboxes TO authenticated;
GRANT ALL ON public.agent_mailboxes TO service_role;
ALTER TABLE public.agent_mailboxes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage agent_mailboxes" ON public.agent_mailboxes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_agent_mailboxes_updated BEFORE UPDATE ON public.agent_mailboxes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Secrets table: intentionally has NO policies for authenticated/anon.
-- Only the service_role (used exclusively inside edge functions) can read
-- or write it, so mailbox passwords never reach the browser or git history.
CREATE TABLE public.agent_mailbox_secrets (
  agent_name text PRIMARY KEY REFERENCES public.agent_mailboxes(agent_name) ON DELETE CASCADE,
  password text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.agent_mailbox_secrets TO service_role;
ALTER TABLE public.agent_mailbox_secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.agent_mail_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('outbound','inbound','test')),
  from_addr text,
  to_addr text,
  subject text,
  status text NOT NULL DEFAULT 'ok',
  error text,
  message_id text,
  actor text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.agent_mail_log TO authenticated;
GRANT ALL ON public.agent_mail_log TO service_role;
ALTER TABLE public.agent_mail_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read agent_mail_log" ON public.agent_mail_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

INSERT INTO public.agent_mailboxes (agent_name, display_name, email) VALUES
  ('az-agent-backend',  'Backend Agent',  'az-agent-backend@alazab.com'),
  ('az-agent-azabot',   'AzaBot Agent',   'az-agent-azabot@alazab.com'),
  ('az-agent-auth',     'Auth Agent',     'az-agent-auth@alazab.com'),
  ('az-agent-prod',     'Production Agent','az-agent-prod@alazab.com'),
  ('az-agent-maint',    'Maintenance Agent','az-agent-maint@alazab.com'),
  ('az-agent-core',     'Core Agent',     'az-agent-core@alazab.com'),
  ('az-agent-bim',      'BIM Agent',      'az-agent-bim@alazab.com'),
  ('az-agent-finance',  'Finance Agent',  'az-agent-finance@alazab.com'),
  ('az-agent-payments', 'Payments Agent', 'az-agent-payments@alazab.com'),
  ('az-agent-copilot',  'Copilot Agent',  'az-agent-copilot@alazab.com'),
  ('az-agent-project',  'Project Agent',  'az-agent-project@alazab.com'),
  ('az-agent-vision',   'Vision Agent',   'az-agent-vision@alazab.com')
ON CONFLICT (agent_name) DO NOTHING;
