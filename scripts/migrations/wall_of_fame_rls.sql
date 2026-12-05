-- B7 Wall of Fame table with strict Row Level Security (Supabase / Postgres)
CREATE TABLE IF NOT EXISTS public.wall_of_fame_entries (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid()::text,
  created_at timestamp NOT NULL DEFAULT now(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  role text CHECK (role IS NULL OR char_length(trim(role)) <= 80),
  business text NOT NULL CHECK (char_length(trim(business)) BETWEEN 2 AND 100),
  city text NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 60),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  short_text text NOT NULL CHECK (char_length(trim(short_text)) BETWEEN 10 AND 500),
  photo_free boolean NOT NULL DEFAULT true,
  consent_public boolean NOT NULL DEFAULT false,
  approved boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS wall_of_fame_approved_created_idx
  ON public.wall_of_fame_entries (approved, created_at DESC);

ALTER TABLE public.wall_of_fame_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "wall_of_fame_public_read_approved" ON public.wall_of_fame_entries;
CREATE POLICY "wall_of_fame_public_read_approved"
  ON public.wall_of_fame_entries
  FOR SELECT
  TO anon, authenticated
  USING (approved = true);

DROP POLICY IF EXISTS "wall_of_fame_public_insert_pending" ON public.wall_of_fame_entries;
CREATE POLICY "wall_of_fame_public_insert_pending"
  ON public.wall_of_fame_entries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (approved = false AND consent_public = true AND photo_free = true);

DROP POLICY IF EXISTS "wall_of_fame_service_role_all" ON public.wall_of_fame_entries;
CREATE POLICY "wall_of_fame_service_role_all"
  ON public.wall_of_fame_entries
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
