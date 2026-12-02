-- ============================================================================
-- Migration: Career Applications Table
-- Date: 2026-11-28
-- Purpose: Persist /careers job applications via serverless backend only
--
-- SECURITY GUARANTEES:
-- - Row Level Security (RLS) ENABLED.
-- - ZERO policies for anon or authenticated roles (blocks all client REST access).
-- - Reads/writes restricted to server-only SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.career_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    linkedin TEXT,
    portfolio TEXT,
    role TEXT NOT NULL,
    experience TEXT NOT NULL,
    why_sagedo TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_career_applications_created_at_desc
    ON public.career_applications (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_career_applications_role
    ON public.career_applications (role);

ALTER TABLE public.career_applications ENABLE ROW LEVEL SECURITY;
