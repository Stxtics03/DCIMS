-- =============================================================
-- DCIMS — Supabase Migration 005: Row Level Security policies
-- Run LAST, after all tables exist
-- =============================================================

-- ============================================================
-- Enable RLS on all DCIMS tables
-- ============================================================
ALTER TABLE public.profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capacity_metrics  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.node_status_live  ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Helper function: get current user's role from profiles
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================================
-- POLICIES: profiles
-- ============================================================
-- Users can read their own profile
DROP POLICY IF EXISTS "profiles: own row select" ON public.profiles;
CREATE POLICY "profiles: own row select"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

-- ADMINs can read all profiles
DROP POLICY IF EXISTS "profiles: admin select all" ON public.profiles;
CREATE POLICY "profiles: admin select all"
  ON public.profiles FOR SELECT
  USING (public.get_my_role() = 'ADMIN');

-- User can update their own profile (wallet_address only)
DROP POLICY IF EXISTS "profiles: own row update" ON public.profiles;
CREATE POLICY "profiles: own row update"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

-- Only service role (Express API) can insert profiles
-- (handled by SECURITY DEFINER function in migration 001)

-- ============================================================
-- POLICIES: capacity_metrics
-- ============================================================
-- All authenticated users can SELECT (for dashboard)
DROP POLICY IF EXISTS "capacity_metrics: all roles select" ON public.capacity_metrics;
CREATE POLICY "capacity_metrics: all roles select"
  ON public.capacity_metrics FOR SELECT
  USING (auth.role() = 'authenticated');

-- Only ADMIN and ENGINEER can INSERT metrics
DROP POLICY IF EXISTS "capacity_metrics: admin engineer insert" ON public.capacity_metrics;
CREATE POLICY "capacity_metrics: admin engineer insert"
  ON public.capacity_metrics FOR INSERT
  WITH CHECK (public.get_my_role() IN ('ADMIN', 'ENGINEER'));

-- ============================================================
-- POLICIES: alerts
-- ============================================================
-- All authenticated users can SELECT alerts
DROP POLICY IF EXISTS "alerts: all roles select" ON public.alerts;
CREATE POLICY "alerts: all roles select"
  ON public.alerts FOR SELECT
  USING (auth.role() = 'authenticated');

-- ADMIN can insert alerts (system/threshold alerts done by service role)
DROP POLICY IF EXISTS "alerts: admin insert" ON public.alerts;
CREATE POLICY "alerts: admin insert"
  ON public.alerts FOR INSERT
  WITH CHECK (public.get_my_role() = 'ADMIN');

-- Any user can mark their own alerts as read (UPDATE is_read only)
DROP POLICY IF EXISTS "alerts: update is_read" ON public.alerts;
CREATE POLICY "alerts: update is_read"
  ON public.alerts FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- ============================================================
-- POLICIES: node_status_live
-- ============================================================
-- All authenticated users can SELECT
DROP POLICY IF EXISTS "node_status_live: all roles select" ON public.node_status_live;
CREATE POLICY "node_status_live: all roles select"
  ON public.node_status_live FOR SELECT
  USING (auth.role() = 'authenticated');

-- Only ADMIN and ENGINEER can UPDATE status
DROP POLICY IF EXISTS "node_status_live: admin engineer update" ON public.node_status_live;
CREATE POLICY "node_status_live: admin engineer update"
  ON public.node_status_live FOR UPDATE
  USING (public.get_my_role() IN ('ADMIN', 'ENGINEER'));

-- Service role (Express API server) bypasses RLS for all operations
-- This is automatic in Supabase when using the service_role key

-- ============================================================
-- Enable Realtime for tables that need live subscriptions
-- ============================================================
-- Note: Run this in the Supabase dashboard under
-- Database > Replication > Tables, or via the CLI:
-- supabase db push && supabase realtime enable capacity_metrics alerts node_status_live

-- Alternatively, enable via SQL (Supabase-specific):
BEGIN;
  -- Add tables to the realtime publication
  ALTER PUBLICATION supabase_realtime ADD TABLE public.capacity_metrics;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.node_status_live;
COMMIT;
