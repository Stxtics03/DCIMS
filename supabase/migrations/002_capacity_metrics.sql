-- =============================================================
-- DCIMS — Supabase Migration 002: capacity_metrics table
-- High-frequency writes from metrics agent (every 60 seconds)
-- =============================================================

CREATE TABLE IF NOT EXISTS public.capacity_metrics (
  id             bigint        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  node_id        integer       NOT NULL,
  cpu_pct        numeric(5,2)  NOT NULL CHECK (cpu_pct BETWEEN 0 AND 100),
  ram_pct        numeric(5,2)  NOT NULL CHECK (ram_pct BETWEEN 0 AND 100),
  storage_pct    numeric(5,2)  NOT NULL CHECK (storage_pct BETWEEN 0 AND 100),
  bandwidth_mbps numeric(10,2) NOT NULL CHECK (bandwidth_mbps >= 0),
  recorded_at    timestamptz   NOT NULL DEFAULT now()
);

-- Index for time-series queries per node
CREATE INDEX IF NOT EXISTS idx_capacity_metrics_node_time
  ON public.capacity_metrics (node_id, recorded_at DESC);

-- Partial index for recent data (last 48 hours - most common query)
CREATE INDEX IF NOT EXISTS idx_capacity_metrics_recent
  ON public.capacity_metrics (recorded_at DESC)
  WHERE recorded_at > now() - INTERVAL '48 hours';

-- Auto-expire old metrics (keep 7 days in Supabase; archive to Oracle)
-- This is run as a Supabase Edge Function cron job in production.
-- For dev, manually run: DELETE FROM capacity_metrics WHERE recorded_at < now() - INTERVAL '7 days';

COMMENT ON TABLE public.capacity_metrics IS
  'Per-minute node capacity readings. Subscribed via Supabase Realtime for live dashboard.';
COMMENT ON COLUMN public.capacity_metrics.node_id IS
  'References Oracle NODES.node_id (no FK in Supabase; cross-DB reference)';
