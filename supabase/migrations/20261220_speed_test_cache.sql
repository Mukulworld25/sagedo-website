-- ============================================================================
-- Migration: Speed Test 24-Hour Cache Table
-- Date: 2026-12-20
-- Run 17: P1.13 Real Google PageSpeed Insights speed test
--
-- SECURITY GUARANTEES:
-- - Row Level Security (RLS) ENABLED.
-- - ZERO policies for anon or authenticated roles (service role / Postgres only).
-- - Caches normalized public website URLs and PageSpeed lab/field metrics for 24h.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.speed_test_cache (
    url VARCHAR(512) PRIMARY KEY,
    result_json JSONB NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_speed_test_cache_expires_at
    ON public.speed_test_cache (expires_at);

ALTER TABLE public.speed_test_cache ENABLE ROW LEVEL SECURITY;
