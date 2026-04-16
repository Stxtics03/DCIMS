-- =============================================================
-- DCIMS — Supabase Migration 004: node_status_live table
-- One row per node. Subscribed via Realtime for topology badges.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.node_status_live (
  node_id         integer     PRIMARY KEY,
  status          text        NOT NULL DEFAULT 'ACTIVE'
                  CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'UNREACHABLE')),
  last_heartbeat  timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Trigger: auto-update updated_at on any change
CREATE OR REPLACE FUNCTION public.handle_node_status_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_node_status_updated_at ON public.node_status_live;
CREATE TRIGGER trg_node_status_updated_at
  BEFORE UPDATE ON public.node_status_live
  FOR EACH ROW EXECUTE FUNCTION public.handle_node_status_updated_at();

-- Seed with known nodes from Oracle seed data (node_ids 1-8)
-- In production these rows are created by the Express API when nodes are registered
INSERT INTO public.node_status_live (node_id, status, last_heartbeat)
VALUES
  (1, 'ACTIVE', now()),
  (2, 'ACTIVE', now()),
  (3, 'ACTIVE', now()),
  (4, 'MAINTENANCE', now() - INTERVAL '30 minutes'),
  (5, 'ACTIVE', now()),
  (6, 'ACTIVE', now()),
  (7, 'ACTIVE', now()),
  (8, 'ACTIVE', now())
ON CONFLICT (node_id) DO UPDATE
  SET status = EXCLUDED.status,
      last_heartbeat = EXCLUDED.last_heartbeat;

COMMENT ON TABLE public.node_status_live IS
  'Live node status. One row per node. Realtime UPDATE events update topology badges.';
