-- =============================================================
-- DCIMS — Oracle SQL — 02_tables.sql
-- Creates all tables with constraints and foreign keys
-- Run AFTER 01_sequences.sql
-- =============================================================

-- Drop in reverse dependency order for re-run safety
BEGIN
  FOR t IN (SELECT table_name FROM user_tables
            WHERE table_name IN (
              'AUDIT_TRAIL','CAPACITY_HISTORY','INCIDENT_LOG','INCIDENTS',
              'CONFIG_SNAPSHOTS','SLA_BREACHES','SLAS','NODES','RACKS',
              'DATACENTERS','USERS'
            ))
  LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS';
  END LOOP;
END;
/

-- ============================================================
-- TABLE: USERS
-- ============================================================
CREATE TABLE USERS (
  user_id         NUMBER          DEFAULT USERS_SEQ.NEXTVAL   CONSTRAINT pk_users PRIMARY KEY,
  supabase_uid    VARCHAR2(36)    CONSTRAINT uq_users_sb_uid UNIQUE NOT NULL,
  full_name       VARCHAR2(100)   NOT NULL,
  email           VARCHAR2(255)   CONSTRAINT uq_users_email UNIQUE NOT NULL,
  role            VARCHAR2(20)    NOT NULL
                  CONSTRAINT ck_users_role CHECK (role IN ('ADMIN','ENGINEER','AUDITOR')),
  wallet_address  VARCHAR2(42)    CONSTRAINT uq_users_wallet UNIQUE,
  status          VARCHAR2(15)    DEFAULT 'ACTIVE'
                  CONSTRAINT ck_users_status CHECK (status IN ('ACTIVE','SUSPENDED','DELETED')),
  created_at      TIMESTAMP       DEFAULT SYSTIMESTAMP,
  last_login      TIMESTAMP
);

COMMENT ON TABLE  USERS IS 'DCIMS system users, mirrored from Supabase Auth';
COMMENT ON COLUMN USERS.supabase_uid IS 'Foreign sync key to Supabase Auth UUID';
COMMENT ON COLUMN USERS.wallet_address IS 'Ethereum wallet address for on-chain transactions';

-- ============================================================
-- TABLE: DATACENTERS
-- ============================================================
CREATE TABLE DATACENTERS (
  dc_id           NUMBER          DEFAULT DC_SEQ.NEXTVAL      CONSTRAINT pk_dc PRIMARY KEY,
  dc_name         VARCHAR2(100)   CONSTRAINT uq_dc_name UNIQUE NOT NULL,
  location        VARCHAR2(255)   NOT NULL,
  total_power_kw  NUMBER(8,2)     NOT NULL,
  cooling_type    VARCHAR2(50)
                  CONSTRAINT ck_dc_cooling CHECK (cooling_type IN ('AIR','LIQUID','IMMERSION') OR cooling_type IS NULL),
  created_at      TIMESTAMP       DEFAULT SYSTIMESTAMP
);

COMMENT ON TABLE DATACENTERS IS 'Physical datacenter facilities';

-- ============================================================
-- TABLE: RACKS
-- ============================================================
CREATE TABLE RACKS (
  rack_id         NUMBER          DEFAULT RACK_SEQ.NEXTVAL    CONSTRAINT pk_racks PRIMARY KEY,
  dc_id           NUMBER          NOT NULL
                  CONSTRAINT fk_racks_dc REFERENCES DATACENTERS(dc_id),
  rack_label      VARCHAR2(20)    CONSTRAINT uq_rack_label UNIQUE NOT NULL,
  zone            VARCHAR2(50)    NOT NULL,
  max_units       NUMBER(3)       NOT NULL,
  max_power_kw    NUMBER(6,2)     NOT NULL,
  created_at      TIMESTAMP       DEFAULT SYSTIMESTAMP
);

COMMENT ON TABLE RACKS IS 'Physical server racks within datacenters';

-- ============================================================
-- TABLE: NODES
-- ============================================================
CREATE TABLE NODES (
  node_id           NUMBER        DEFAULT NODE_SEQ.NEXTVAL    CONSTRAINT pk_nodes PRIMARY KEY,
  rack_id           NUMBER        NOT NULL
                    CONSTRAINT fk_nodes_rack REFERENCES RACKS(rack_id),
  hostname          VARCHAR2(100) CONSTRAINT uq_nodes_hostname UNIQUE NOT NULL,
  ip_address        VARCHAR2(45)  CONSTRAINT uq_nodes_ip UNIQUE NOT NULL,
  node_type         VARCHAR2(30)  NOT NULL
                    CONSTRAINT ck_nodes_type CHECK (node_type IN ('COMPUTE','STORAGE','NETWORK','HYPERVISOR')),
  cpu_cores         NUMBER(4)     NOT NULL,
  ram_gb            NUMBER(6)     NOT NULL,
  storage_tb        NUMBER(8,2)   NOT NULL,
  os                VARCHAR2(100),
  status            VARCHAR2(20)  DEFAULT 'PROVISIONING'
                    CONSTRAINT ck_nodes_status CHECK (status IN ('PROVISIONING','ACTIVE','MAINTENANCE','DECOMMISSIONED')),
  rack_unit_start   NUMBER(3)     NOT NULL,
  rack_unit_end     NUMBER(3)     NOT NULL,
  commissioned_at   TIMESTAMP,
  decommissioned_at TIMESTAMP,
  created_by        NUMBER        CONSTRAINT fk_nodes_creator REFERENCES USERS(user_id),
  created_at        TIMESTAMP     DEFAULT SYSTIMESTAMP,
  CONSTRAINT ck_nodes_rack_units CHECK (rack_unit_end >= rack_unit_start)
);

CREATE INDEX idx_nodes_rack_id ON NODES(rack_id);
CREATE INDEX idx_nodes_status  ON NODES(status);

COMMENT ON TABLE NODES IS 'Physical and virtual server nodes';

-- ============================================================
-- TABLE: SLAS
-- ============================================================
CREATE TABLE SLAS (
  sla_id              NUMBER          DEFAULT SLA_SEQ.NEXTVAL  CONSTRAINT pk_slas PRIMARY KEY,
  node_id             NUMBER          CONSTRAINT fk_slas_node REFERENCES NODES(node_id),
  rack_id             NUMBER          CONSTRAINT fk_slas_rack REFERENCES RACKS(rack_id),
  client_name         VARCHAR2(100)   NOT NULL,
  uptime_target_pct   NUMBER(5,2)     NOT NULL
                      CONSTRAINT ck_slas_uptime CHECK (uptime_target_pct BETWEEN 0 AND 100),
  response_time_ms    NUMBER(6)       NOT NULL,
  penalty_eth         NUMBER(12,6)    NOT NULL,
  start_date          DATE            NOT NULL,
  end_date            DATE            NOT NULL,
  contract_tx_hash    VARCHAR2(66)    CONSTRAINT uq_slas_tx UNIQUE NOT NULL,
  status              VARCHAR2(15)    DEFAULT 'ACTIVE'
                      CONSTRAINT ck_slas_status CHECK (status IN ('ACTIVE','EXPIRED','TERMINATED')),
  created_by          NUMBER          CONSTRAINT fk_slas_creator REFERENCES USERS(user_id),
  created_at          TIMESTAMP       DEFAULT SYSTIMESTAMP,
  CONSTRAINT ck_slas_dates    CHECK (end_date > start_date),
  CONSTRAINT ck_slas_target   CHECK (node_id IS NOT NULL OR rack_id IS NOT NULL)
);

CREATE INDEX idx_slas_node_id ON SLAS(node_id);
CREATE INDEX idx_slas_status  ON SLAS(status);

COMMENT ON TABLE SLAS IS 'Service Level Agreements. contract_tx_hash links to on-chain registry.';

-- ============================================================
-- TABLE: SLA_BREACHES
-- ============================================================
CREATE TABLE SLA_BREACHES (
  breach_id           NUMBER          DEFAULT BREACH_SEQ.NEXTVAL CONSTRAINT pk_breaches PRIMARY KEY,
  sla_id              NUMBER          NOT NULL
                      CONSTRAINT fk_breaches_sla REFERENCES SLAS(sla_id),
  detected_at         TIMESTAMP       NOT NULL,
  actual_uptime_pct   NUMBER(5,2)     NOT NULL,
  breach_duration_min NUMBER(8)       NOT NULL,
  breach_tx_hash      VARCHAR2(66)    CONSTRAINT uq_breach_tx UNIQUE NOT NULL,
  block_number        NUMBER(12)      NOT NULL,
  acknowledged_by     NUMBER          CONSTRAINT fk_breach_ack REFERENCES USERS(user_id),
  acknowledged_at     TIMESTAMP
);

CREATE INDEX idx_breaches_sla_id ON SLA_BREACHES(sla_id);

COMMENT ON TABLE SLA_BREACHES IS 'SLA breach events. breach_tx_hash is immutable on-chain proof.';

-- ============================================================
-- TABLE: CONFIG_SNAPSHOTS
-- ============================================================
CREATE TABLE CONFIG_SNAPSHOTS (
  snapshot_id       NUMBER          DEFAULT SNAPSHOT_SEQ.NEXTVAL CONSTRAINT pk_snapshots PRIMARY KEY,
  node_id           NUMBER          NOT NULL
                    CONSTRAINT fk_snapshots_node REFERENCES NODES(node_id),
  version           NUMBER(4)       NOT NULL,
  ipfs_cid          VARCHAR2(100)   NOT NULL,
  plaintext_hash    VARCHAR2(64)    NOT NULL,
  file_size_bytes   NUMBER(12)      NOT NULL,
  uploaded_by       NUMBER          NOT NULL
                    CONSTRAINT fk_snapshots_user REFERENCES USERS(user_id),
  uploaded_at       TIMESTAMP       DEFAULT SYSTIMESTAMP,
  notes             VARCHAR2(500),
  CONSTRAINT uq_snapshots_version UNIQUE (node_id, version)
);

CREATE INDEX idx_snapshots_node_id ON CONFIG_SNAPSHOTS(node_id);

COMMENT ON TABLE CONFIG_SNAPSHOTS IS 'Encrypted node config versions stored on IPFS.';

-- ============================================================
-- TABLE: INCIDENTS
-- ============================================================
CREATE TABLE INCIDENTS (
  incident_id   NUMBER          DEFAULT INCIDENT_SEQ.NEXTVAL CONSTRAINT pk_incidents PRIMARY KEY,
  title         VARCHAR2(200)   NOT NULL,
  description   CLOB,
  severity      VARCHAR2(2)     NOT NULL
                CONSTRAINT ck_incidents_sev CHECK (severity IN ('P1','P2','P3','P4')),
  status        VARCHAR2(15)    DEFAULT 'OPEN'
                CONSTRAINT ck_incidents_status CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
  node_id       NUMBER          CONSTRAINT fk_incidents_node REFERENCES NODES(node_id),
  rack_id       NUMBER          CONSTRAINT fk_incidents_rack REFERENCES RACKS(rack_id),
  raised_by     NUMBER          NOT NULL
                CONSTRAINT fk_incidents_raiser REFERENCES USERS(user_id),
  assigned_to   NUMBER          CONSTRAINT fk_incidents_assignee REFERENCES USERS(user_id),
  raised_at     TIMESTAMP       DEFAULT SYSTIMESTAMP,
  resolved_at   TIMESTAMP
);

CREATE INDEX idx_incidents_status   ON INCIDENTS(status);
CREATE INDEX idx_incidents_severity ON INCIDENTS(severity);
CREATE INDEX idx_incidents_node_id  ON INCIDENTS(node_id);

COMMENT ON TABLE INCIDENTS IS 'Operational incidents affecting nodes or racks.';

-- ============================================================
-- TABLE: INCIDENT_LOG
-- ============================================================
CREATE TABLE INCIDENT_LOG (
  log_id        NUMBER          DEFAULT INCLOG_SEQ.NEXTVAL CONSTRAINT pk_inclog PRIMARY KEY,
  incident_id   NUMBER          NOT NULL
                CONSTRAINT fk_inclog_incident REFERENCES INCIDENTS(incident_id),
  changed_by    NUMBER          NOT NULL
                CONSTRAINT fk_inclog_user REFERENCES USERS(user_id),
  old_status    VARCHAR2(15),
  new_status    VARCHAR2(15)    NOT NULL,
  note          VARCHAR2(1000),
  changed_at    TIMESTAMP       DEFAULT SYSTIMESTAMP
);

CREATE INDEX idx_inclog_incident_id ON INCIDENT_LOG(incident_id);

COMMENT ON TABLE INCIDENT_LOG IS 'Full audit trail for every incident status transition.';

-- ============================================================
-- TABLE: CAPACITY_HISTORY (Partitioned Archive)
-- ============================================================
CREATE TABLE CAPACITY_HISTORY (
  history_id          NUMBER          DEFAULT HISTORY_SEQ.NEXTVAL CONSTRAINT pk_history PRIMARY KEY,
  node_id             NUMBER          NOT NULL
                      CONSTRAINT fk_history_node REFERENCES NODES(node_id),
  snapshot_date       DATE            NOT NULL,
  avg_cpu_pct         NUMBER(5,2)     NOT NULL,
  avg_ram_pct         NUMBER(5,2)     NOT NULL,
  avg_storage_pct     NUMBER(5,2)     NOT NULL,
  avg_bandwidth_mbps  NUMBER(10,2)    NOT NULL,
  uptime_minutes      NUMBER(6)       NOT NULL,
  CONSTRAINT uq_history_node_date UNIQUE (node_id, snapshot_date)
);

CREATE INDEX idx_history_node_date ON CAPACITY_HISTORY(node_id, snapshot_date DESC);

COMMENT ON TABLE CAPACITY_HISTORY IS 'Daily capacity aggregate archive, populated by PKG_CAPACITY.archive_daily_metrics.';

-- ============================================================
-- TABLE: AUDIT_TRAIL
-- ============================================================
CREATE TABLE AUDIT_TRAIL (
  audit_id      NUMBER          DEFAULT AUDIT_SEQ.NEXTVAL CONSTRAINT pk_audit PRIMARY KEY,
  table_name    VARCHAR2(60)    NOT NULL,
  operation     VARCHAR2(10)    NOT NULL
                CONSTRAINT ck_audit_op CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  record_pk     VARCHAR2(100)   NOT NULL,
  performed_by  VARCHAR2(100)   NOT NULL,
  performed_at  TIMESTAMP       DEFAULT SYSTIMESTAMP,
  old_values    CLOB,
  new_values    CLOB,
  ip_address    VARCHAR2(45)
);

CREATE INDEX idx_audit_table    ON AUDIT_TRAIL(table_name);
CREATE INDEX idx_audit_op       ON AUDIT_TRAIL(operation);
CREATE INDEX idx_audit_perf_at  ON AUDIT_TRAIL(performed_at DESC);
CREATE INDEX idx_audit_perf_by  ON AUDIT_TRAIL(performed_by);

COMMENT ON TABLE AUDIT_TRAIL IS '100% DML coverage audit log. Populated by Oracle triggers.';

COMMIT;
SELECT 'All DCIMS tables created successfully' AS status FROM DUAL;
