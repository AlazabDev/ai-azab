
CREATE TABLE public.foundry_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('agent','model','tool')),
  name text NOT NULL,
  project text,
  status text,
  version text,
  endpoint text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.foundry_catalog TO authenticated;
GRANT ALL ON public.foundry_catalog TO service_role;
ALTER TABLE public.foundry_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage foundry_catalog" ON public.foundry_catalog FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_foundry_catalog_updated BEFORE UPDATE ON public.foundry_catalog
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.mcp_tools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  target_url text,
  http_method text NOT NULL DEFAULT 'POST',
  headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  input_schema jsonb NOT NULL DEFAULT '{"type":"object","properties":{},"additionalProperties":false}'::jsonb,
  handler text NOT NULL DEFAULT 'http',
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mcp_tools TO authenticated;
GRANT ALL ON public.mcp_tools TO service_role;
ALTER TABLE public.mcp_tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage mcp_tools" ON public.mcp_tools FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_mcp_tools_updated BEFORE UPDATE ON public.mcp_tools
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.mcp_call_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_name text NOT NULL,
  arguments jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb,
  status text NOT NULL DEFAULT 'ok',
  error text,
  duration_ms integer NOT NULL DEFAULT 0,
  actor text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mcp_call_logs TO authenticated;
GRANT ALL ON public.mcp_call_logs TO service_role;
ALTER TABLE public.mcp_call_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read mcp_call_logs" ON public.mcp_call_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.gateway_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL,
  scopes text[] NOT NULL DEFAULT ARRAY['api:read']::text[],
  enabled boolean NOT NULL DEFAULT true,
  last_used_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gateway_api_keys TO authenticated;
GRANT ALL ON public.gateway_api_keys TO service_role;
ALTER TABLE public.gateway_api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage gateway_api_keys" ON public.gateway_api_keys FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_gateway_api_keys_updated BEFORE UPDATE ON public.gateway_api_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  slug text NOT NULL UNIQUE,
  secret text NOT NULL,
  forward_url text,
  enabled boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhook_endpoints TO authenticated;
GRANT ALL ON public.webhook_endpoints TO service_role;
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage webhook_endpoints" ON public.webhook_endpoints FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_webhook_endpoints_updated BEFORE UPDATE ON public.webhook_endpoints
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  source text,
  headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  signature_valid boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'received',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.webhook_events TO authenticated;
GRANT ALL ON public.webhook_events TO service_role;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read webhook_events" ON public.webhook_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins delete webhook_events" ON public.webhook_events FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

INSERT INTO public.foundry_catalog (kind, name, project, status, version, endpoint) VALUES
  ('agent','az-agent-auth','az-ai-gateway','Running','3',NULL),
  ('agent','az-agent-azabot','az-ai-gateway','Running','7',NULL),
  ('agent','az-agent-backend','az-ai-gateway','Running','3',NULL),
  ('agent','az-agent-bim','az-ai-gateway','Running','4',NULL),
  ('agent','az-agent-copilot','az-ai-gateway','Running','3',NULL),
  ('agent','az-agent-core','az-ai-gateway','Running','6',NULL),
  ('agent','az-agent-finance','az-ai-gateway','Running','5',NULL),
  ('agent','az-agent-maint','az-ai-gateway','Running','22',NULL),
  ('agent','az-agent-payments','az-ai-gateway','Running','4',NULL),
  ('agent','az-agent-prod','az-ai-gateway','Running','11',NULL),
  ('agent','az-agent-project','az-ai-gateway','Running','2',NULL),
  ('agent','az-agent-vision','az-ai-gateway','Running','3',NULL),
  ('model','az-model-maint','az-ai-gateway','Succeeded','2025-11-13',NULL),
  ('model','az-model-finance','az-ai-gateway','Succeeded','2026-04-23',NULL),
  ('model','az-model-core','az-ai-gateway','Succeeded','2026-04-24',NULL),
  ('model','az-models-text','az-ai-gateway','Succeeded','1',NULL),
  ('model','az-model-gpt','az-ai-gateway','Succeeded','2026-07-09',NULL),
  ('model','az-model-mini','az-ai-gateway','Succeeded','2026-03-17',NULL),
  ('model','az-model-sol','az-ai-gateway','Succeeded','2026-07-09',NULL),
  ('model','gpt-5.1','proj-cpsazabk','Succeeded','2025-11-13',NULL),
  ('tool','FoundryMCPServerpreview','az-ai-gateway','Active',NULL,'https://mcp.ai.azure.com'),
  ('tool','AzureSpeechMCPServer','az-ai-gateway','Active',NULL,'https://az-ai-resource.cognitiveservices.azure.com/speech'),
  ('tool','aisearchazabrgai13631b8blqr','az-ai-gateway','Active',NULL,'https://aisearchazabrgai136311.search.windows.net/'),
  ('tool','UberFixMCPServer','az-ai-gateway','Active',NULL,'https://mcp.svc.cloud.microsoft/enterprise'),
  ('tool','az-uberfix-mcp','az-ai-gateway','Active',NULL,'https://az-ai-gateway.azure-api.net/tool-az-ai-gateway-ala'),
  ('tool','AzureDevOpsMCPServerpreview','az-ai-gateway','Active',NULL,'https://mcp.dev.azure.com/azab'),
  ('tool','a2a-prod-to-maint','az-ai-gateway','Active',NULL,'https://az-ai-resource.services.ai.azure.com/api/projects/a2a'),
  ('tool','a2a-maint-to-prod','az-ai-gateway','Active',NULL,'https://az-ai-resource.services.ai.azure.com/api/projects/a2a');
