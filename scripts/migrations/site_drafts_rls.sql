-- B9 Prompt-to-Website Drafts table with RLS and 14-day expiry support
CREATE TABLE IF NOT EXISTS public.site_drafts (
  id varchar(32) PRIMARY KEY,
  spec_json jsonb NOT NULL,
  prompt text NOT NULL CHECK (char_length(trim(prompt)) BETWEEN 10 AND 800),
  city text CHECK (city IS NULL OR char_length(trim(city)) <= 60),
  ip_hash varchar(64),
  lead_name text,
  lead_email text,
  lead_phone text,
  consent boolean NOT NULL DEFAULT false,
  status varchar(32) NOT NULL DEFAULT 'draft',
  created_at timestamp NOT NULL DEFAULT now(),
  expires_at timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS site_drafts_ip_created_idx
  ON public.site_drafts (ip_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS site_drafts_expires_idx
  ON public.site_drafts (expires_at);

ALTER TABLE public.site_drafts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_drafts_no_public_list" ON public.site_drafts;
CREATE POLICY "site_drafts_no_public_list"
  ON public.site_drafts
  FOR SELECT
  TO anon, authenticated
  USING (false);

DROP POLICY IF EXISTS "site_drafts_service_role_all" ON public.site_drafts;
CREATE POLICY "site_drafts_service_role_all"
  ON public.site_drafts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON public.site_drafts FROM anon, authenticated;

-- Public read strictly by exact unguessable non-expired ID (never exposes lead contact PII)
CREATE OR REPLACE FUNCTION public.get_site_draft_by_id(draft_id varchar)
RETURNS TABLE (
  id varchar,
  spec_json jsonb,
  city text,
  status varchar,
  created_at timestamp,
  expires_at timestamp
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.id, d.spec_json, d.city, d.status, d.created_at, d.expires_at
  FROM public.site_drafts d
  WHERE d.id = draft_id
    AND d.expires_at > now()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_site_draft_by_id(varchar) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_site_draft_by_id(varchar) TO anon, authenticated, service_role;
