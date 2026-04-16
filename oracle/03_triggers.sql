-- =============================================================
-- DCIMS — Oracle SQL — 03_triggers.sql
-- Audit triggers (NODES, SLAS, INCIDENTS, USERS)
-- + Config snapshot auto-version trigger
-- Run AFTER 02_tables.sql
-- =============================================================

-- Helper function to serialize a row to JSON string
-- Used inside trigger bodies to build old_values / new_values

-- ============================================================
-- TRIGGER: TRG_NODES_AUDIT
-- ============================================================
CREATE OR REPLACE TRIGGER TRG_NODES_AUDIT
  AFTER INSERT OR UPDATE OR DELETE ON NODES
  FOR EACH ROW
DECLARE
  v_op         VARCHAR2(10);
  v_pk         VARCHAR2(100);
  v_old_json   CLOB := NULL;
  v_new_json   CLOB := NULL;
BEGIN
  IF    INSERTING THEN v_op := 'INSERT'; v_pk := TO_CHAR(:NEW.node_id);
  ELSIF UPDATING  THEN v_op := 'UPDATE'; v_pk := TO_CHAR(:NEW.node_id);
  ELSE                 v_op := 'DELETE'; v_pk := TO_CHAR(:OLD.node_id);
  END IF;

  IF UPDATING OR DELETING THEN
    v_old_json :=
      '{"node_id":'    || :OLD.node_id              ||
      ',"hostname":"'  || :OLD.hostname              || '"' ||
      ',"ip_address":"'|| :OLD.ip_address            || '"' ||
      ',"status":"'    || :OLD.status                || '"' ||
      ',"rack_id":'    || :OLD.rack_id               ||
      ',"node_type":"' || :OLD.node_type             || '"' ||
      ',"cpu_cores":'  || :OLD.cpu_cores             ||
      ',"ram_gb":'     || :OLD.ram_gb                ||
      ',"storage_tb":' || :OLD.storage_tb            ||
      '}';
  END IF;

  IF INSERTING OR UPDATING THEN
    v_new_json :=
      '{"node_id":'    || :NEW.node_id              ||
      ',"hostname":"'  || :NEW.hostname              || '"' ||
      ',"ip_address":"'|| :NEW.ip_address            || '"' ||
      ',"status":"'    || :NEW.status                || '"' ||
      ',"rack_id":'    || :NEW.rack_id               ||
      ',"node_type":"' || :NEW.node_type             || '"' ||
      ',"cpu_cores":'  || :NEW.cpu_cores             ||
      ',"ram_gb":'     || :NEW.ram_gb                ||
      ',"storage_tb":' || :NEW.storage_tb            ||
      '}';
  END IF;

  INSERT INTO AUDIT_TRAIL (table_name, operation, record_pk, performed_by, old_values, new_values)
  VALUES ('NODES', v_op, v_pk, SYS_CONTEXT('USERENV','SESSION_USER'), v_old_json, v_new_json);
END TRG_NODES_AUDIT;
/

-- ============================================================
-- TRIGGER: TRG_SLAS_AUDIT
-- ============================================================
CREATE OR REPLACE TRIGGER TRG_SLAS_AUDIT
  AFTER INSERT OR UPDATE OR DELETE ON SLAS
  FOR EACH ROW
DECLARE
  v_op       VARCHAR2(10);
  v_pk       VARCHAR2(100);
  v_old_json CLOB := NULL;
  v_new_json CLOB := NULL;
BEGIN
  IF    INSERTING THEN v_op := 'INSERT'; v_pk := TO_CHAR(:NEW.sla_id);
  ELSIF UPDATING  THEN v_op := 'UPDATE'; v_pk := TO_CHAR(:NEW.sla_id);
  ELSE                 v_op := 'DELETE'; v_pk := TO_CHAR(:OLD.sla_id);
  END IF;

  IF UPDATING OR DELETING THEN
    v_old_json :=
      '{"sla_id":'             || :OLD.sla_id             ||
      ',"client_name":"'       || :OLD.client_name        || '"' ||
      ',"uptime_target_pct":'  || :OLD.uptime_target_pct  ||
      ',"status":"'            || :OLD.status             || '"' ||
      ',"contract_tx_hash":"'  || :OLD.contract_tx_hash   || '"' ||
      '}';
  END IF;

  IF INSERTING OR UPDATING THEN
    v_new_json :=
      '{"sla_id":'             || :NEW.sla_id             ||
      ',"client_name":"'       || :NEW.client_name        || '"' ||
      ',"uptime_target_pct":'  || :NEW.uptime_target_pct  ||
      ',"status":"'            || :NEW.status             || '"' ||
      ',"contract_tx_hash":"'  || :NEW.contract_tx_hash   || '"' ||
      '}';
  END IF;

  INSERT INTO AUDIT_TRAIL (table_name, operation, record_pk, performed_by, old_values, new_values)
  VALUES ('SLAS', v_op, v_pk, SYS_CONTEXT('USERENV','SESSION_USER'), v_old_json, v_new_json);
END TRG_SLAS_AUDIT;
/

-- ============================================================
-- TRIGGER: TRG_INCIDENTS_AUDIT
-- ============================================================
CREATE OR REPLACE TRIGGER TRG_INCIDENTS_AUDIT
  AFTER INSERT OR UPDATE OR DELETE ON INCIDENTS
  FOR EACH ROW
DECLARE
  v_op       VARCHAR2(10);
  v_pk       VARCHAR2(100);
  v_old_json CLOB := NULL;
  v_new_json CLOB := NULL;
BEGIN
  IF    INSERTING THEN v_op := 'INSERT'; v_pk := TO_CHAR(:NEW.incident_id);
  ELSIF UPDATING  THEN v_op := 'UPDATE'; v_pk := TO_CHAR(:NEW.incident_id);
  ELSE                 v_op := 'DELETE'; v_pk := TO_CHAR(:OLD.incident_id);
  END IF;

  IF UPDATING OR DELETING THEN
    v_old_json :=
      '{"incident_id":'  || :OLD.incident_id   ||
      ',"title":"'       || REPLACE(:OLD.title,'"','\"') || '"' ||
      ',"severity":"'    || :OLD.severity       || '"' ||
      ',"status":"'      || :OLD.status         || '"' ||
      ',"node_id":'      || NVL(TO_CHAR(:OLD.node_id),'null') ||
      ',"assigned_to":'  || NVL(TO_CHAR(:OLD.assigned_to),'null') ||
      '}';
  END IF;

  IF INSERTING OR UPDATING THEN
    v_new_json :=
      '{"incident_id":'  || :NEW.incident_id   ||
      ',"title":"'       || REPLACE(:NEW.title,'"','\"') || '"' ||
      ',"severity":"'    || :NEW.severity       || '"' ||
      ',"status":"'      || :NEW.status         || '"' ||
      ',"node_id":'      || NVL(TO_CHAR(:NEW.node_id),'null') ||
      ',"assigned_to":'  || NVL(TO_CHAR(:NEW.assigned_to),'null') ||
      '}';
  END IF;

  INSERT INTO AUDIT_TRAIL (table_name, operation, record_pk, performed_by, old_values, new_values)
  VALUES ('INCIDENTS', v_op, v_pk, SYS_CONTEXT('USERENV','SESSION_USER'), v_old_json, v_new_json);
END TRG_INCIDENTS_AUDIT;
/

-- ============================================================
-- TRIGGER: TRG_USERS_AUDIT
-- ============================================================
CREATE OR REPLACE TRIGGER TRG_USERS_AUDIT
  AFTER INSERT OR UPDATE OR DELETE ON USERS
  FOR EACH ROW
DECLARE
  v_op       VARCHAR2(10);
  v_pk       VARCHAR2(100);
  v_old_json CLOB := NULL;
  v_new_json CLOB := NULL;
BEGIN
  IF    INSERTING THEN v_op := 'INSERT'; v_pk := TO_CHAR(:NEW.user_id);
  ELSIF UPDATING  THEN v_op := 'UPDATE'; v_pk := TO_CHAR(:NEW.user_id);
  ELSE                 v_op := 'DELETE'; v_pk := TO_CHAR(:OLD.user_id);
  END IF;

  IF UPDATING OR DELETING THEN
    v_old_json :=
      '{"user_id":'         || :OLD.user_id                    ||
      ',"email":"'          || :OLD.email                       || '"' ||
      ',"role":"'           || :OLD.role                        || '"' ||
      ',"status":"'         || :OLD.status                      || '"' ||
      ',"wallet_address":"' || NVL(:OLD.wallet_address,'null')  || '"' ||
      '}';
  END IF;

  IF INSERTING OR UPDATING THEN
    v_new_json :=
      '{"user_id":'         || :NEW.user_id                    ||
      ',"email":"'          || :NEW.email                       || '"' ||
      ',"role":"'           || :NEW.role                        || '"' ||
      ',"status":"'         || :NEW.status                      || '"' ||
      ',"wallet_address":"' || NVL(:NEW.wallet_address,'null')  || '"' ||
      '}';
  END IF;

  INSERT INTO AUDIT_TRAIL (table_name, operation, record_pk, performed_by, old_values, new_values)
  VALUES ('USERS', v_op, v_pk, SYS_CONTEXT('USERENV','SESSION_USER'), v_old_json, v_new_json);
END TRG_USERS_AUDIT;
/

-- ============================================================
-- TRIGGER: TRG_SNAPSHOT_VERSION
-- Auto-increments version per node_id BEFORE INSERT
-- ============================================================
CREATE OR REPLACE TRIGGER TRG_SNAPSHOT_VERSION
  BEFORE INSERT ON CONFIG_SNAPSHOTS
  FOR EACH ROW
DECLARE
  v_max_version NUMBER;
BEGIN
  SELECT NVL(MAX(version), 0)
  INTO   v_max_version
  FROM   CONFIG_SNAPSHOTS
  WHERE  node_id = :NEW.node_id;

  :NEW.version := v_max_version + 1;
END TRG_SNAPSHOT_VERSION;
/

-- Verify triggers compiled successfully
SELECT trigger_name, status
FROM   user_triggers
WHERE  trigger_name IN (
  'TRG_NODES_AUDIT','TRG_SLAS_AUDIT','TRG_INCIDENTS_AUDIT',
  'TRG_USERS_AUDIT','TRG_SNAPSHOT_VERSION'
)
ORDER BY trigger_name;
