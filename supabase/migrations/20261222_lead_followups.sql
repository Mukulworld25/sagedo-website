-- ============================================================================
-- Migration: Lead Follow-up Emails (Consent-Only) & One-Click Unsubscribes
-- Date: 2026-12-22
-- Master Run 18 (P6.8)
--
-- SECURITY GUARANTEES:
-- - Row Level Security (RLS) ENABLED on both new tables.
-- - ZERO policies for anon or authenticated roles (service role / Postgres only).
-- - Follow-ups only target leads with email + recorded email_followup_consent.
-- - Max 3 emails per lead email address ever; stops on order or unsubscribe.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.email_unsubscribes (
    email VARCHAR(255) PRIMARY KEY,
    token VARCHAR(128) NOT NULL UNIQUE,
    source VARCHAR(64) NOT NULL DEFAULT 'lead_followup',
    reason TEXT,
    unsubscribed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.email_unsubscribes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.lead_followup_emails (
    id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_source VARCHAR(32) NOT NULL,
    lead_id VARCHAR(128) NOT NULL,
    lead_email VARCHAR(255) NOT NULL,
    step VARCHAR(16) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'claimed',
    unsubscribe_token VARCHAR(128) NOT NULL UNIQUE,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_lead_followup_emails_unique_step
    ON public.lead_followup_emails (lead_source, lead_id, step);

CREATE INDEX IF NOT EXISTS idx_lead_followup_emails_email
    ON public.lead_followup_emails (lead_email);

CREATE INDEX IF NOT EXISTS idx_lead_followup_emails_token
    ON public.lead_followup_emails (unsubscribe_token);

ALTER TABLE public.lead_followup_emails ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.demo_requests
    ADD COLUMN IF NOT EXISTS email TEXT,
    ADD COLUMN IF NOT EXISTS email_followup_consent BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS email_followup_consent_at TIMESTAMPTZ;
