-- =============================================================
-- DCIMS — Oracle SQL — 05_views.sql
-- Application views used by the Express API
-- Run AFTER 04_packages.sql
-- =============================================================

-- ============================================================
-- VIEW: VW_ACTIVE_NODES
-- All ACTIVE nodes with rack and datacenter info
-- Used by: GET /api/nodes (dashboard grid)
-- ============================================================
CREATE OR REPLACE VIEW VW_ACTIVE_NODES AS
SELECT
  n.node_id,
  n.hostname,
  n.ip_address,
  n.node_type,
  n.cpu_cores,
  n.ram_gb,
  n.storage_tb,
  n.os,
  n.status,
  n.rack_unit_start,
  n.rack_unit_end,
  n.commissioned_at,
  n.created_at,
  r.rack_id,
  r.rack_label,
  r.zone             AS rack_zone,
  r.max_units        AS rack_max_units,
  r.max_power_kw     AS rack_max_power_kw,
  d.dc_id,
  d.dc_name,
  d.location         AS dc_location,
  u.full_name        AS created_by_name
FROM NODES n
JOIN RACKS r          ON r.rack_id  = n.rack_id
JOIN DATACENTERS d    ON d.dc_id    = r.dc_id
LEFT JOIN USERS u     ON u.user_id  = n.created_by
WHERE n.status = 'ACTIVE';

COMMENT ON TABLE VW_ACTIVE_NODES IS
  'Active nodes with full rack and datacenter context. Primary view for dashboard.';

-- ============================================================
-- VIEW: VW_ALL_NODES
-- All nodes regardless of status (for admin management)
-- ============================================================
CREATE OR REPLACE VIEW VW_ALL_NODES AS
SELECT
  n.node_id,
  n.hostname,
  n.ip_address,
  n.node_type,
  n.cpu_cores,
  n.ram_gb,
  n.storage_tb,
  n.os,
  n.status,
  n.rack_unit_start,
  n.rack_unit_end,
  n.commissioned_at,
  n.decommissioned_at,
  n.created_at,
  r.rack_id,
  r.rack_label,
  r.zone       AS rack_zone,
  d.dc_id,
  d.dc_name,
  u.full_name  AS created_by_name
FROM NODES n
JOIN RACKS r       ON r.rack_id = n.rack_id
JOIN DATACENTERS d ON d.dc_id   = r.dc_id
LEFT JOIN USERS u  ON u.user_id = n.created_by;

-- ============================================================
-- VIEW: VW_SLA_STATUS
-- SLA summary with breach counts and compliance %
-- Used by: GET /api/slas (SLA Console)
-- ============================================================
CREATE OR REPLACE VIEW VW_SLA_STATUS AS
SELECT
  s.sla_id,
  s.client_name,
  s.node_id,
  s.rack_id,
  n.hostname          AS node_hostname,
  r.rack_label,
  s.uptime_target_pct,
  s.response_time_ms,
  s.penalty_eth,
  s.start_date,
  s.end_date,
  s.status            AS sla_status,
  s.contract_tx_hash,
  s.created_at,
  u.full_name         AS created_by_name,
  COUNT(b.breach_id)  AS breach_count,
  SUM(NVL(b.breach_duration_min, 0)) AS total_breach_minutes,
  CASE
    WHEN COUNT(b.breach_id) = 0 THEN 100
    ELSE ROUND(
      (1 - COUNT(b.breach_id) /
           GREATEST((TRUNC(LEAST(s.end_date, SYSDATE)) - s.start_date + 1), 1)
      ) * 100, 4)
  END                 AS compliance_pct
FROM SLAS s
LEFT JOIN NODES n       ON n.node_id  = s.node_id
LEFT JOIN RACKS r       ON r.rack_id  = s.rack_id
LEFT JOIN USERS u       ON u.user_id  = s.created_by
LEFT JOIN SLA_BREACHES b ON b.sla_id  = s.sla_id
GROUP BY
  s.sla_id, s.client_name, s.node_id, s.rack_id,
  n.hostname, r.rack_label,
  s.uptime_target_pct, s.response_time_ms, s.penalty_eth,
  s.start_date, s.end_date, s.status, s.contract_tx_hash,
  s.created_at, u.full_name;

COMMENT ON TABLE VW_SLA_STATUS IS
  'SLA status with breach counts and computed compliance %. Primary view for SLA Console.';

-- ============================================================
-- VIEW: VW_OPEN_INCIDENTS
-- OPEN and IN_PROGRESS incidents with user and node details
-- Used by: GET /api/incidents (incident queue)
-- ============================================================
CREATE OR REPLACE VIEW VW_OPEN_INCIDENTS AS
SELECT
  i.incident_id,
  i.title,
  i.severity,
  i.status,
  i.raised_at,
  i.resolved_at,
  n.node_id,
  n.hostname              AS node_hostname,
  r.rack_label,
  d.dc_name,
  ur.full_name            AS raised_by_name,
  ur.email                AS raised_by_email,
  ua.full_name            AS assigned_to_name,
  ua.email                AS assigned_to_email,
  i.raised_by,
  i.assigned_to,
  -- Time open in minutes
  ROUND((SYSTIMESTAMP - i.raised_at) * 24 * 60, 0) AS minutes_open
FROM INCIDENTS i
LEFT JOIN NODES n      ON n.node_id  = i.node_id
LEFT JOIN RACKS r      ON r.rack_id  = NVL(n.rack_id, i.rack_id)
LEFT JOIN DATACENTERS d ON d.dc_id   = r.dc_id
LEFT JOIN USERS ur     ON ur.user_id = i.raised_by
LEFT JOIN USERS ua     ON ua.user_id = i.assigned_to
WHERE i.status IN ('OPEN', 'IN_PROGRESS')
ORDER BY
  DECODE(i.severity,'P1',1,'P2',2,'P3',3,'P4',4),
  i.raised_at;

COMMENT ON TABLE VW_OPEN_INCIDENTS IS
  'Active incidents (OPEN + IN_PROGRESS) with full context for incident queue.';

-- ============================================================
-- VIEW: VW_NODE_CAPACITY_LATEST
-- Most recent daily capacity snapshot per node
-- Used by: Node detail page capacity summary
-- ============================================================
CREATE OR REPLACE VIEW VW_NODE_CAPACITY_LATEST AS
SELECT
  n.node_id,
  n.hostname,
  n.status,
  n.cpu_cores,
  n.ram_gb,
  n.storage_tb,
  ch.snapshot_date,
  ch.avg_cpu_pct,
  ch.avg_ram_pct,
  ch.avg_storage_pct,
  ch.avg_bandwidth_mbps,
  ch.uptime_minutes,
  ROUND(ch.uptime_minutes / 1440 * 100, 2) AS uptime_pct
FROM NODES n
LEFT JOIN CAPACITY_HISTORY ch
  ON ch.node_id = n.node_id
  AND ch.snapshot_date = (
    SELECT MAX(snapshot_date)
    FROM   CAPACITY_HISTORY
    WHERE  node_id = n.node_id
  )
WHERE n.status = 'ACTIVE';

COMMENT ON TABLE VW_NODE_CAPACITY_LATEST IS
  'Latest daily capacity snapshot per active node. Used by node detail headers.';

COMMIT;
SELECT 'All DCIMS views created successfully' AS status FROM DUAL;
