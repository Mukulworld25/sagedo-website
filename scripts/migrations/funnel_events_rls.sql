-- B9 Funnel Events table & daily aggregation view (strictly anonymous, no PII)
CREATE TABLE IF NOT EXISTS public.funnel_events (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid()::text,
  event_name varchar(64) NOT NULL,
  page varchar(120) NOT NULL DEFAULT '/',
  ref_id varchar(120),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS funnel_events_created_at_idx
  ON public.funnel_events (created_at DESC);

CREATE INDEX IF NOT EXISTS funnel_events_event_day_idx
  ON public.funnel_events (event_name, created_at DESC);

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS funnel_events_no_public_read ON public.funnel_events;
CREATE POLICY funnel_events_no_public_read
  ON public.funnel_events
  FOR SELECT
  TO anon, authenticated
  USING (false);

DROP POLICY IF EXISTS funnel_events_public_insert ON public.funnel_events;
CREATE POLICY funnel_events_public_insert
  ON public.funnel_events
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    event_name IN (
      'bruno_opened',
      'bruno_quick_button',
      'draft_started',
      'draft_completed',
      'draft_lead_submitted',
      'order_started',
      'checkout_opened',
      'wall_feedback_submitted'
    )
  );

DROP POLICY IF EXISTS funnel_events_service_role_all ON public.funnel_events;
CREATE POLICY funnel_events_service_role_all
  ON public.funnel_events
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Daily funnel breakdown in IST for Supabase Studio / admin review only (no public read)
CREATE OR REPLACE VIEW public.funnel_daily
WITH (security_invoker = true) AS
SELECT
  ((created_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date AS day_ist,
  event_name,
  page,
  COALESCE(ref_id, '') AS package_or_draft_id,
  COUNT(*)::bigint AS total_count
FROM public.funnel_events
GROUP BY 1, 2, 3, 4
ORDER BY 1 DESC, 5 DESC;

REVOKE ALL ON public.funnel_daily FROM anon, authenticated;
GRANT SELECT ON public.funnel_daily TO service_role;
