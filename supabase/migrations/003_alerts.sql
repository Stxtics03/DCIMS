-- =============================================================
-- DCIMS — Supabase Migration 003: alerts table
-- System alerts written by Express API threshhold checker
-- Subscribed via Supabase Realtime by AlertBell component
-- =============================================================

CREATE TABLE IF NOT EXISTS public.alerts (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  node_id     integer,    -- NULL for system-level alerts
  alert_type  text        NOT NULL
              CHECK (alert_type IN (
                'CPU_HIGH', 'RAM_HIGH', 'STORAGE_HIGH',
                'SLA_BREACH', 'NODE_DOWN', 'INCIDENT_P1'
              )),
  message     text        NOT NULL,
  severity    text        NOT NULL DEFAULT 'WARNING'
              CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
  is_read     boolean     NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Index for unread alerts (notification bell query)
CREATE INDEX IF NOT EXISTS idx_alerts_unread
  ON public.alerts (created_at DESC)
  WHERE is_read = false;

CREATE INDEX IF NOT EXISTS idx_alerts_node_id
  ON public.alerts (node_id, created_at DESC);

COMMENT ON TABLE public.alerts IS
  'System alerts. INSERTs are subscribed via Realtime to trigger toast notifications.';
