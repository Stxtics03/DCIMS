-- =============================================================
-- DCIMS — Oracle SQL — 04_packages.sql
-- PL/SQL packages: PKG_REPORTS + PKG_CAPACITY
-- + DBMS_SCHEDULER job for nightly archive
-- Run AFTER 03_triggers.sql
-- =============================================================

-- ============================================================
-- PACKAGE: PKG_REPORTS — Specification
-- ============================================================
CREATE OR REPLACE PACKAGE PKG_REPORTS AS

  -- Capacity report: avg CPU/RAM/storage per node for date range
  FUNCTION capacity_report(
    p_dc_id       IN NUMBER,
    p_start_date  IN DATE,
    p_end_date    IN DATE
  ) RETURN SYS_REFCURSOR;

  -- Uptime report: uptime % per node for date range
  FUNCTION uptime_report(
    p_dc_id       IN NUMBER,
    p_start_date  IN DATE,
    p_end_date    IN DATE
  ) RETURN SYS_REFCURSOR;

  -- Incident report: count by severity, avg MTTR
  FUNCTION incident_report(
    p_start_date  IN DATE,
    p_end_date    IN DATE
  ) RETURN SYS_REFCURSOR;

  -- SLA compliance: breach list + compliance % for a specific SLA
  FUNCTION sla_compliance_report(
    p_sla_id IN NUMBER
  ) RETURN SYS_REFCURSOR;

END PKG_REPORTS;
/

-- ============================================================
-- PACKAGE: PKG_REPORTS — Body
-- ============================================================
CREATE OR REPLACE PACKAGE BODY PKG_REPORTS AS

  -- ----------------------------------------------------------
  FUNCTION capacity_report(
    p_dc_id       IN NUMBER,
    p_start_date  IN DATE,
    p_end_date    IN DATE
  ) RETURN SYS_REFCURSOR IS
    v_cur SYS_REFCURSOR;
  BEGIN
    OPEN v_cur FOR
      SELECT
        n.node_id,
        n.hostname,
        n.node_type,
        r.rack_label,
        d.dc_name,
        ROUND(AVG(ch.avg_cpu_pct),     2) AS avg_cpu_pct,
        ROUND(AVG(ch.avg_ram_pct),     2) AS avg_ram_pct,
        ROUND(AVG(ch.avg_storage_pct), 2) AS avg_storage_pct,
        ROUND(AVG(ch.avg_bandwidth_mbps), 2) AS avg_bandwidth_mbps,
        COUNT(ch.snapshot_date)           AS days_sampled
      FROM   NODES n
      JOIN   RACKS r        ON r.rack_id = n.rack_id
      JOIN   DATACENTERS d  ON d.dc_id   = r.dc_id
      LEFT JOIN CAPACITY_HISTORY ch
              ON ch.node_id = n.node_id
             AND ch.snapshot_date BETWEEN p_start_date AND p_end_date
      WHERE  (p_dc_id IS NULL OR d.dc_id = p_dc_id)
      GROUP BY n.node_id, n.hostname, n.node_type, r.rack_label, d.dc_name
      ORDER BY n.hostname;
    RETURN v_cur;
  END capacity_report;

  -- ----------------------------------------------------------
  FUNCTION uptime_report(
    p_dc_id       IN NUMBER,
    p_start_date  IN DATE,
    p_end_date    IN DATE
  ) RETURN SYS_REFCURSOR IS
    v_cur SYS_REFCURSOR;
    -- Days in range; 1440 minutes/day
    v_total_minutes NUMBER :=
      (TRUNC(p_end_date) - TRUNC(p_start_date) + 1) * 1440;
  BEGIN
    OPEN v_cur FOR
      SELECT
        n.node_id,
        n.hostname,
        r.rack_label,
        d.dc_name,
        SUM(ch.uptime_minutes) AS total_uptime_minutes,
        (CASE
           WHEN v_total_minutes > 0
           THEN ROUND(SUM(ch.uptime_minutes) / v_total_minutes * 100, 4)
           ELSE NULL
         END) AS uptime_pct,
        COUNT(ch.snapshot_date) AS days_sampled
      FROM   NODES n
      JOIN   RACKS r       ON r.rack_id = n.rack_id
      JOIN   DATACENTERS d ON d.dc_id   = r.dc_id
      LEFT JOIN CAPACITY_HISTORY ch
             ON ch.node_id = n.node_id
            AND ch.snapshot_date BETWEEN p_start_date AND p_end_date
      WHERE  (p_dc_id IS NULL OR d.dc_id = p_dc_id)
        AND  n.status != 'PROVISIONING'
      GROUP BY n.node_id, n.hostname, r.rack_label, d.dc_name
      ORDER BY uptime_pct ASC NULLS LAST;
    RETURN v_cur;
  END uptime_report;

  -- ----------------------------------------------------------
  FUNCTION incident_report(
    p_start_date IN DATE,
    p_end_date   IN DATE
  ) RETURN SYS_REFCURSOR IS
    v_cur SYS_REFCURSOR;
  BEGIN
    OPEN v_cur FOR
      SELECT
        i.severity,
        COUNT(*)                                              AS total_incidents,
        SUM(CASE WHEN i.status = 'RESOLVED' OR i.status = 'CLOSED' THEN 1 ELSE 0 END) AS resolved_count,
        ROUND(
          AVG(
            CASE WHEN i.resolved_at IS NOT NULL
            THEN (i.resolved_at - i.raised_at) * 24 * 60  -- minutes
            END
          ), 2
        ) AS avg_mttr_minutes,
        MIN(CASE WHEN i.resolved_at IS NOT NULL
            THEN (i.resolved_at - i.raised_at) * 24 * 60 END) AS min_mttr_minutes,
        MAX(CASE WHEN i.resolved_at IS NOT NULL
            THEN (i.resolved_at - i.raised_at) * 24 * 60 END) AS max_mttr_minutes
      FROM   INCIDENTS i
      WHERE  i.raised_at >= p_start_date
        AND  i.raised_at <  p_end_date + 1
      GROUP BY i.severity
      ORDER BY
        DECODE(i.severity,'P1',1,'P2',2,'P3',3,'P4',4);
    RETURN v_cur;
  END incident_report;

  -- ----------------------------------------------------------
  FUNCTION sla_compliance_report(
    p_sla_id IN NUMBER
  ) RETURN SYS_REFCURSOR IS
    v_cur SYS_REFCURSOR;
  BEGIN
    OPEN v_cur FOR
      SELECT
        s.sla_id,
        s.client_name,
        s.uptime_target_pct,
        s.penalty_eth,
        s.start_date,
        s.end_date,
        s.status,
        s.contract_tx_hash,
        COUNT(b.breach_id)                 AS total_breaches,
        ROUND(
          CASE
            WHEN COUNT(b.breach_id) = 0 THEN 100
            ELSE (1 - COUNT(b.breach_id) /
                      GREATEST(
                        (TRUNC(SYSDATE) - s.start_date + 1), 1
                      )
                 ) * 100
          END, 4
        )                                  AS compliance_pct,
        SUM(b.breach_duration_min)         AS total_breach_minutes,
        b.breach_id,
        b.detected_at,
        b.actual_uptime_pct,
        b.breach_duration_min,
        b.breach_tx_hash,
        b.block_number,
        b.acknowledged_at
      FROM   SLAS s
      LEFT JOIN SLA_BREACHES b ON b.sla_id = s.sla_id
      WHERE  s.sla_id = p_sla_id
      GROUP BY
        s.sla_id, s.client_name, s.uptime_target_pct, s.penalty_eth,
        s.start_date, s.end_date, s.status, s.contract_tx_hash,
        b.breach_id, b.detected_at, b.actual_uptime_pct,
        b.breach_duration_min, b.breach_tx_hash, b.block_number,
        b.acknowledged_at
      ORDER BY b.detected_at DESC NULLS LAST;
    RETURN v_cur;
  END sla_compliance_report;

END PKG_REPORTS;
/

-- ============================================================
-- PACKAGE: PKG_CAPACITY — Specification
-- ============================================================
CREATE OR REPLACE PACKAGE PKG_CAPACITY AS

  -- Aggregate Supabase-synced metrics into CAPACITY_HISTORY
  -- Called nightly by DBMS_SCHEDULER
  PROCEDURE archive_daily_metrics(p_snapshot_date IN DATE DEFAULT TRUNC(SYSDATE - 1));

  -- Return the latest capacity snapshot for a specific node
  FUNCTION get_node_utilisation(p_node_id IN NUMBER) RETURN SYS_REFCURSOR;

END PKG_CAPACITY;
/

-- ============================================================
-- PACKAGE: PKG_CAPACITY — Body
-- ============================================================
CREATE OR REPLACE PACKAGE BODY PKG_CAPACITY AS

  -- ----------------------------------------------------------
  PROCEDURE archive_daily_metrics(
    p_snapshot_date IN DATE DEFAULT TRUNC(SYSDATE - 1)
  ) IS
    v_count NUMBER := 0;
  BEGIN
    -- Merge from a staging table (dcims_metrics_staging) populated
    -- by the Express API from Supabase capacity_metrics data.
    -- The staging table holds raw per-minute readings synced via API.
    -- In production replace this with a DB link or direct Supabase sync.
    MERGE INTO CAPACITY_HISTORY tgt
    USING (
      SELECT
        node_id,
        p_snapshot_date                     AS snapshot_date,
        ROUND(AVG(cpu_pct),     2)          AS avg_cpu_pct,
        ROUND(AVG(ram_pct),     2)          AS avg_ram_pct,
        ROUND(AVG(storage_pct), 2)          AS avg_storage_pct,
        ROUND(AVG(bandwidth_mbps), 2)       AS avg_bandwidth_mbps,
        -- Uptime = minutes where cpu_pct > 0 (node was responding)
        SUM(CASE WHEN cpu_pct > 0 THEN 1 ELSE 0 END) AS uptime_minutes
      FROM   dcims_metrics_staging
      WHERE  TRUNC(recorded_at) = p_snapshot_date
      GROUP BY node_id
    ) src
    ON (tgt.node_id = src.node_id AND tgt.snapshot_date = src.snapshot_date)
    WHEN MATCHED THEN
      UPDATE SET
        tgt.avg_cpu_pct        = src.avg_cpu_pct,
        tgt.avg_ram_pct        = src.avg_ram_pct,
        tgt.avg_storage_pct    = src.avg_storage_pct,
        tgt.avg_bandwidth_mbps = src.avg_bandwidth_mbps,
        tgt.uptime_minutes     = src.uptime_minutes
    WHEN NOT MATCHED THEN
      INSERT (node_id, snapshot_date, avg_cpu_pct, avg_ram_pct,
              avg_storage_pct, avg_bandwidth_mbps, uptime_minutes)
      VALUES (src.node_id, src.snapshot_date, src.avg_cpu_pct,
              src.avg_ram_pct, src.avg_storage_pct,
              src.avg_bandwidth_mbps, src.uptime_minutes);

    v_count := SQL%ROWCOUNT;

    -- Purge staging after archive
    DELETE FROM dcims_metrics_staging
    WHERE  TRUNC(recorded_at) = p_snapshot_date;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE(
      'archive_daily_metrics: ' || v_count || ' nodes archived for ' ||
      TO_CHAR(p_snapshot_date,'YYYY-MM-DD')
    );
  EXCEPTION
    WHEN OTHERS THEN
      ROLLBACK;
      DBMS_OUTPUT.PUT_LINE('archive_daily_metrics ERROR: ' || SQLERRM);
      RAISE;
  END archive_daily_metrics;

  -- ----------------------------------------------------------
  FUNCTION get_node_utilisation(p_node_id IN NUMBER) RETURN SYS_REFCURSOR IS
    v_cur SYS_REFCURSOR;
  BEGIN
    OPEN v_cur FOR
      SELECT
        n.node_id,
        n.hostname,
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
      FROM   NODES n
      LEFT JOIN CAPACITY_HISTORY ch ON ch.node_id = n.node_id
      WHERE  n.node_id = p_node_id
      ORDER BY ch.snapshot_date DESC NULLS LAST
      FETCH FIRST 30 ROWS ONLY;  -- last 30 days
    RETURN v_cur;
  END get_node_utilisation;

END PKG_CAPACITY;
/

-- ============================================================
-- Staging table for metrics sync (Express API writes here)
-- ============================================================
BEGIN
  EXECUTE IMMEDIATE '
    CREATE TABLE dcims_metrics_staging (
      staging_id     NUMBER         GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      node_id        NUMBER         NOT NULL,
      cpu_pct        NUMBER(5,2),
      ram_pct        NUMBER(5,2),
      storage_pct    NUMBER(5,2),
      bandwidth_mbps NUMBER(10,2),
      recorded_at    TIMESTAMP      DEFAULT SYSTIMESTAMP
    )';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -955 THEN RAISE; END IF;  -- ORA-00955: table already exists
END;
/

CREATE INDEX IF NOT EXISTS idx_staging_node_date
  ON dcims_metrics_staging(node_id, recorded_at);

-- ============================================================
-- DBMS_SCHEDULER: Nightly archive job at 01:00 AM
-- ============================================================
BEGIN
  DBMS_SCHEDULER.CREATE_JOB(
    job_name        => 'DCIMS_NIGHTLY_ARCHIVE',
    job_type        => 'PLSQL_BLOCK',
    job_action      => 'BEGIN PKG_CAPACITY.archive_daily_metrics; END;',
    start_date      => TRUNC(SYSDATE + 1) + 1/24,  -- 01:00 AM tomorrow
    repeat_interval => 'FREQ=DAILY;BYHOUR=1;BYMINUTE=0;BYSECOND=0',
    enabled         => TRUE,
    comments        => 'DCIMS: Archive daily capacity metrics from staging into CAPACITY_HISTORY'
  );
  DBMS_OUTPUT.PUT_LINE('Scheduler job DCIMS_NIGHTLY_ARCHIVE created.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -27477 THEN  -- Job already exists
      DBMS_SCHEDULER.ENABLE('DCIMS_NIGHTLY_ARCHIVE');
      DBMS_OUTPUT.PUT_LINE('Scheduler job already exists. Enabled.');
    ELSE
      RAISE;
    END IF;
END;
/

COMMIT;
SELECT 'PKG_REPORTS and PKG_CAPACITY created successfully' AS status FROM DUAL;
