-- =============================================================
-- DCIMS — Oracle SQL — 06_seed.sql
-- Realistic test data: 2 DCs, 4 racks, 8 nodes, 3 users,
-- 2 SLAs, 4 incidents, 30 days capacity history
-- Run AFTER 05_views.sql
-- =============================================================

-- Clean up in reverse FK order
DELETE FROM AUDIT_TRAIL;
DELETE FROM CAPACITY_HISTORY;
DELETE FROM INCIDENT_LOG;
DELETE FROM INCIDENTS;
DELETE FROM SLA_BREACHES;
DELETE FROM SLAS;
DELETE FROM CONFIG_SNAPSHOTS;
DELETE FROM NODES;
DELETE FROM RACKS;
DELETE FROM DATACENTERS;
DELETE FROM USERS;
COMMIT;

-- ============================================================
-- USERS
-- ============================================================
INSERT INTO USERS (supabase_uid, full_name, email, role, wallet_address, status)
VALUES ('a1b2c3d4-0001-0001-0001-000000000001', 'Arjun Sharma', 'admin@dcims.io',
        'ADMIN', '0xABcDEf1234567890aBcDeF1234567890AbCdEf12', 'ACTIVE');

INSERT INTO USERS (supabase_uid, full_name, email, role, wallet_address, status)
VALUES ('a1b2c3d4-0002-0002-0002-000000000002', 'Priya Patel', 'engineer@dcims.io',
        'ENGINEER', '0x1234567890AbCdEf1234567890aBcDeF12345678', 'ACTIVE');

INSERT INTO USERS (supabase_uid, full_name, email, role, status)
VALUES ('a1b2c3d4-0003-0003-0003-000000000003', 'Rahul Verma', 'auditor@dcims.io',
        'AUDITOR', 'ACTIVE');

COMMIT;

-- ============================================================
-- DATACENTERS
-- ============================================================
INSERT INTO DATACENTERS (dc_name, location, total_power_kw, cooling_type)
VALUES ('Chennai DC-1', '12, IT Highway, Sholinganallur, Chennai, TN 600119', 2400.00, 'AIR');

INSERT INTO DATACENTERS (dc_name, location, total_power_kw, cooling_type)
VALUES ('Mumbai DC-2', '5, SEEPZ, Andheri East, Mumbai, MH 400096', 3600.00, 'LIQUID');

COMMIT;

-- ============================================================
-- RACKS (2 per DC)
-- ============================================================
INSERT INTO RACKS (dc_id, rack_label, zone, max_units, max_power_kw)
SELECT dc_id, 'ROW-A-R01', 'Zone A', 42, 12.50 FROM DATACENTERS WHERE dc_name = 'Chennai DC-1';

INSERT INTO RACKS (dc_id, rack_label, zone, max_units, max_power_kw)
SELECT dc_id, 'ROW-A-R02', 'Zone A', 42, 12.50 FROM DATACENTERS WHERE dc_name = 'Chennai DC-1';

INSERT INTO RACKS (dc_id, rack_label, zone, max_units, max_power_kw)
SELECT dc_id, 'ROW-B-R01', 'Zone B', 48, 16.00 FROM DATACENTERS WHERE dc_name = 'Mumbai DC-2';

INSERT INTO RACKS (dc_id, rack_label, zone, max_units, max_power_kw)
SELECT dc_id, 'ROW-B-R02', 'Zone B', 48, 16.00 FROM DATACENTERS WHERE dc_name = 'Mumbai DC-2';

COMMIT;

-- ============================================================
-- NODES (2 per rack = 8 total)
-- ============================================================
-- Chennai ROW-A-R01
INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'srv-prod-001', '10.0.1.101', 'COMPUTE', 64, 256, 10.00,
       'Ubuntu 22.04 LTS', 'ACTIVE', 1, 4, SYSTIMESTAMP - 180, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-A-R01' AND u.email = 'admin@dcims.io';

INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'srv-prod-002', '10.0.1.102', 'COMPUTE', 64, 256, 10.00,
       'Ubuntu 22.04 LTS', 'ACTIVE', 5, 8, SYSTIMESTAMP - 180, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-A-R01' AND u.email = 'admin@dcims.io';

-- Chennai ROW-A-R02
INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'stor-prod-001', '10.0.1.201', 'STORAGE', 32, 128, 200.00,
       'CentOS Stream 9', 'ACTIVE', 1, 4, SYSTIMESTAMP - 120, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-A-R02' AND u.email = 'engineer@dcims.io';

INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'hyp-prod-001', '10.0.1.202', 'HYPERVISOR', 128, 512, 50.00,
       'VMware ESXi 8.0', 'MAINTENANCE', 5, 10, SYSTIMESTAMP - 90, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-A-R02' AND u.email = 'admin@dcims.io';

-- Mumbai ROW-B-R01
INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'srv-mum-001', '10.1.1.101', 'COMPUTE', 96, 384, 20.00,
       'RHEL 9.2', 'ACTIVE', 1, 4, SYSTIMESTAMP - 60, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-B-R01' AND u.email = 'admin@dcims.io';

INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'net-mum-001', '10.1.1.201', 'NETWORK', 16, 64, 2.00,
       'Cumulus Linux 5.x', 'ACTIVE', 5, 7, SYSTIMESTAMP - 60, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-B-R01' AND u.email = 'engineer@dcims.io';

-- Mumbai ROW-B-R02
INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, commissioned_at, created_by)
SELECT r.rack_id, 'srv-mum-002', '10.1.1.102', 'COMPUTE', 96, 384, 20.00,
       'RHEL 9.2', 'ACTIVE', 1, 4, SYSTIMESTAMP - 30, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-B-R02' AND u.email = 'admin@dcims.io';

INSERT INTO NODES (rack_id, hostname, ip_address, node_type, cpu_cores, ram_gb, storage_tb,
                   os, status, rack_unit_start, rack_unit_end, created_by)
SELECT r.rack_id, 'srv-mum-003', '10.1.1.103', 'COMPUTE', 64, 256, 10.00,
       'Ubuntu 22.04 LTS', 'PROVISIONING', 5, 8, u.user_id
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-B-R02' AND u.email = 'engineer@dcims.io';

COMMIT;

-- ============================================================
-- SLAS (2 SLAs for active nodes)
-- Using placeholder tx hashes (replace with real Hardhat values)
-- ============================================================
INSERT INTO SLAS (node_id, client_name, uptime_target_pct, response_time_ms,
                  penalty_eth, start_date, end_date, contract_tx_hash, status, created_by)
SELECT n.node_id, 'TechCorp India Ltd', 99.9, 200, 0.5,
       TRUNC(SYSDATE) - 90, TRUNC(SYSDATE) + 275,
       '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
       'ACTIVE', u.user_id
FROM NODES n, USERS u
WHERE n.hostname = 'srv-prod-001' AND u.email = 'admin@dcims.io';

INSERT INTO SLAS (node_id, client_name, uptime_target_pct, response_time_ms,
                  penalty_eth, start_date, end_date, contract_tx_hash, status, created_by)
SELECT n.node_id, 'FinServ Corp Mumbai', 99.5, 500, 0.25,
       TRUNC(SYSDATE) - 60, TRUNC(SYSDATE) + 305,
       '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
       'ACTIVE', u.user_id
FROM NODES n, USERS u
WHERE n.hostname = 'srv-mum-001' AND u.email = 'admin@dcims.io';

COMMIT;

-- ============================================================
-- SLA_BREACHES (1 breach on SLA 1)
-- ============================================================
INSERT INTO SLA_BREACHES (sla_id, detected_at, actual_uptime_pct, breach_duration_min,
                          breach_tx_hash, block_number)
SELECT s.sla_id, SYSTIMESTAMP - 15, 98.7, 37,
       '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
       4250178
FROM   SLAS s WHERE s.contract_tx_hash LIKE '0xaaa%';

COMMIT;

-- ============================================================
-- INCIDENTS (4 incidents across severity levels)
-- ============================================================
INSERT INTO INCIDENTS (title, description, severity, status, node_id, raised_by, assigned_to, raised_at)
SELECT 'Disk I/O saturation — stor-prod-001',
       'Storage node reporting >95% I/O wait. Application writes timing out.',
       'P1', 'IN_PROGRESS', n.node_id, ur.user_id, ua.user_id,
       SYSTIMESTAMP - 0.08  -- 2 hours ago
FROM NODES n, USERS ur, USERS ua
WHERE n.hostname = 'stor-prod-001'
  AND ur.email = 'engineer@dcims.io'
  AND ua.email = 'engineer@dcims.io';

INSERT INTO INCIDENTS (title, description, severity, status, node_id, raised_by, raised_at)
SELECT 'Intermittent packet loss — net-mum-001',
       'Network node showing 2% packet loss on uplink. Traffic impact is minor.',
       'P2', 'OPEN', n.node_id, u.user_id,
       SYSTIMESTAMP - 0.25  -- 6 hours ago
FROM NODES n, USERS u WHERE n.hostname = 'net-mum-001' AND u.email = 'engineer@dcims.io';

INSERT INTO INCIDENTS (title, description, severity, status, node_id, raised_by, raised_at, resolved_at)
SELECT 'NTP drift warning — srv-prod-002',
       'Clock drift exceeded 128ms threshold. Corrected by chrony.',
       'P3', 'RESOLVED', n.node_id, u.user_id,
       SYSTIMESTAMP - 2, SYSTIMESTAMP - 1
FROM NODES n, USERS u WHERE n.hostname = 'srv-prod-002' AND u.email = 'engineer@dcims.io';

INSERT INTO INCIDENTS (title, description, severity, status, rack_id, raised_by, raised_at)
SELECT 'Rack cooling fan noise — ROW-A-R01',
       'Unusual fan noise reported. May indicate impending hardware failure.',
       'P4', 'OPEN', r.rack_id, u.user_id,
       SYSTIMESTAMP - 1
FROM RACKS r, USERS u WHERE r.rack_label = 'ROW-A-R01' AND u.email = 'admin@dcims.io';

COMMIT;

-- ============================================================
-- INCIDENT_LOG (status transition for incident 1)
-- ============================================================
INSERT INTO INCIDENT_LOG (incident_id, changed_by, old_status, new_status, note)
SELECT i.incident_id, u.user_id, 'OPEN', 'IN_PROGRESS',
       'Assigned to on-call engineer. Investigating I/O scheduler settings.'
FROM   INCIDENTS i, USERS u
WHERE  i.title LIKE 'Disk I/O saturation%' AND u.email = 'engineer@dcims.io';

COMMIT;

-- ============================================================
-- CAPACITY_HISTORY — 30 days synthetic data for active nodes
-- ============================================================
DECLARE
  CURSOR c_nodes IS
    SELECT node_id FROM NODES WHERE status = 'ACTIVE';
  v_cpu    NUMBER;
  v_ram    NUMBER;
  v_stor   NUMBER;
  v_bw     NUMBER;
  v_uptime NUMBER;
BEGIN
  FOR node_rec IN c_nodes LOOP
    FOR i IN 1..30 LOOP
      -- Simulate realistic but varying metrics with some randomness
      v_cpu    := ROUND(40 + DBMS_RANDOM.VALUE(0, 45), 2);  -- 40-85%
      v_ram    := ROUND(50 + DBMS_RANDOM.VALUE(0, 35), 2);  -- 50-85%
      v_stor   := ROUND(30 + DBMS_RANDOM.VALUE(0, 40), 2);  -- 30-70%
      v_bw     := ROUND(200 + DBMS_RANDOM.VALUE(0, 600), 2);-- 200-800 Mbps
      v_uptime := LEAST(1440, ROUND(1420 + DBMS_RANDOM.VALUE(0, 20)));

      INSERT INTO CAPACITY_HISTORY
        (node_id, snapshot_date, avg_cpu_pct, avg_ram_pct, avg_storage_pct,
         avg_bandwidth_mbps, uptime_minutes)
      VALUES
        (node_rec.node_id, TRUNC(SYSDATE) - i,
         v_cpu, v_ram, v_stor, v_bw, v_uptime);
    END LOOP;
  END LOOP;
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('Capacity history seeded for 30 days.');
END;
/

SELECT 'Seed data inserted successfully' AS status FROM DUAL;
SELECT 'Users: ' || COUNT(*) AS summary FROM USERS
UNION ALL
SELECT 'Nodes: ' || COUNT(*) FROM NODES
UNION ALL
SELECT 'SLAs: ' || COUNT(*) FROM SLAS
UNION ALL
SELECT 'Incidents: ' || COUNT(*) FROM INCIDENTS
UNION ALL
SELECT 'Capacity history: ' || COUNT(*) FROM CAPACITY_HISTORY;
