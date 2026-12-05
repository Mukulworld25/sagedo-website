-- ============================================================================
-- Migration: Strategy Call Booking Requests Table
-- Date: 2026-11-28
-- Purpose: Persist /book-call lead submissions via serverless backend only
--
-- SECURITY GUARANTEES:
-- - Row Level Security (RLS) ENABLED.
-- - ZERO policies for anon or authenticated roles (blocks all client REST access).
-- - Reads/writes restricted to server-only SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.book_call_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    email TEXT NOT NULL,
    business_name TEXT,
    intent TEXT NOT NULL DEFAULT 'strategy_call',
    service TEXT NOT NULL,
    preferred_date TEXT,
    preferred_time TEXT,
    brief TEXT,
    sprint_lock BOOLEAN NOT NULL DEFAULT false,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_book_call_requests_created_at_desc
    ON public.book_call_requests (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_book_call_requests_status
    ON public.book_call_requests (status);

ALTER TABLE public.book_call_requests ENABLE ROW LEVEL SECURITY;
