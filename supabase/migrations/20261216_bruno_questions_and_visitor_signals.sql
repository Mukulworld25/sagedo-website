-- ============================================================================
-- Migration: Bruno Questions, Visitor Signals & Segmented Funnel Columns
-- Date: 2026-12-16
-- Run 15: Measure + Know the Visitor (Pillars 1 and 3)
--
-- SECURITY GUARANTEES:
-- - Row Level Security (RLS) ENABLED on both new tables.
-- - ZERO policies for anon or authenticated roles (service role / Postgres only).
-- - bruno_questions stores strictly PII-scrubbed question counts per week.
-- - visitor_signals stores zero emails/phones; keyed by ephemeral session_hash.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bruno_questions (
    id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
    week VARCHAR(16) NOT NULL,
    text TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bruno_questions_week_text_unique
    ON public.bruno_questions (week, text);

CREATE INDEX IF NOT EXISTS idx_bruno_questions_week_count_desc
    ON public.bruno_questions (week, count DESC);

ALTER TABLE public.bruno_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.visitor_signals (
    id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
    session_hash VARCHAR(64) NOT NULL,
    age_band VARCHAR(32),
    business_type TEXT,
    website TEXT,
    city TEXT,
    work_style VARCHAR(32),
    track VARCHAR(32) NOT NULL DEFAULT 'fast_visual',
    needs_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    consent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_visitor_signals_session_hash_unique
    ON public.visitor_signals (session_hash);

CREATE INDEX IF NOT EXISTS idx_visitor_signals_track_created_at
    ON public.visitor_signals (track, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_visitor_signals_age_band_created_at
    ON public.visitor_signals (age_band, created_at DESC);

ALTER TABLE public.visitor_signals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.funnel_events
    ADD COLUMN IF NOT EXISTS track VARCHAR(32),
    ADD COLUMN IF NOT EXISTS age_band VARCHAR(32),
    ADD COLUMN IF NOT EXISTS work_style VARCHAR(32);

CREATE INDEX IF NOT EXISTS idx_funnel_events_track
    ON public.funnel_events (track);

CREATE INDEX IF NOT EXISTS idx_funnel_events_age_band
    ON public.funnel_events (age_band);
