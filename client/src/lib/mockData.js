/**
 * DCIMS Mock Data Layer
 * Provides realistic demo data for all API endpoints when running in mock mode.
 * Activated when VITE_MOCK_AUTH=true in .env
 */

// ── Helpers ───────────────────────────────────────────────────────────────────
const daysAgo  = (d) => new Date(Date.now() - d * 86400000).toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();
const minsAgo  = (m) => new Date(Date.now() - m * 60000).toISOString();
const future   = (d) => new Date(Date.now() + d * 86400000).toISOString();

// ── Racks ─────────────────────────────────────────────────────────────────────
export const MOCK_RACKS = [
  { RACK_ID: 1, RACK_LABEL: "R-01-A", DATACENTER_ZONE: "Zone A", TOTAL_UNITS: 42, USED_UNITS: 36, POWER_KW: 18.2 },
  { RACK_ID: 2, RACK_LABEL: "R-01-B", DATACENTER_ZONE: "Zone A", TOTAL_UNITS: 42, USED_UNITS: 28, POWER_KW: 12.5 },
  { RACK_ID: 3, RACK_LABEL: "R-02-A", DATACENTER_ZONE: "Zone B", TOTAL_UNITS: 48, USED_UNITS: 44, POWER_KW: 22.1 },
  { RACK_ID: 4, RACK_LABEL: "R-02-B", DATACENTER_ZONE: "Zone B", TOTAL_UNITS: 48, USED_UNITS: 19, POWER_KW: 9.8  },
];

// ── Nodes ─────────────────────────────────────────────────────────────────────
export const MOCK_NODES = [
  {
    NODE_ID: 1, RACK_ID: 1, HOSTNAME: "srv-compute-001", IP_ADDRESS: "10.0.1.10",
    NODE_TYPE: "COMPUTE", STATUS: "ACTIVE", CPU_CORES: 64, RAM_GB: 512,
    STORAGE_TB: 20, OS: "Ubuntu 22.04 LTS",
    RACK_UNIT_START: 1, RACK_UNIT_END: 2, REGISTERED_AT: daysAgo(180),
    CPU_USAGE_PCT: 72.4, RAM_USAGE_PCT: 58.1, STORAGE_USAGE_PCT: 41.2, UPTIME_PCT: 99.95,
  },
  {
    NODE_ID: 2, RACK_ID: 1, HOSTNAME: "srv-compute-002", IP_ADDRESS: "10.0.1.11",
    NODE_TYPE: "COMPUTE", STATUS: "ACTIVE", CPU_CORES: 64, RAM_GB: 512,
    STORAGE_TB: 20, OS: "Ubuntu 22.04 LTS",
    RACK_UNIT_START: 3, RACK_UNIT_END: 4, REGISTERED_AT: daysAgo(175),
    CPU_USAGE_PCT: 44.8, RAM_USAGE_PCT: 71.3, STORAGE_USAGE_PCT: 33.7, UPTIME_PCT: 99.99,
  },
  {
    NODE_ID: 3, RACK_ID: 2, HOSTNAME: "srv-storage-001", IP_ADDRESS: "10.0.1.20",
    NODE_TYPE: "STORAGE", STATUS: "ACTIVE", CPU_CORES: 16, RAM_GB: 128,
    STORAGE_TB: 500, OS: "RHEL 9.2",
    RACK_UNIT_START: 1, RACK_UNIT_END: 4, REGISTERED_AT: daysAgo(200),
    CPU_USAGE_PCT: 18.3, RAM_USAGE_PCT: 32.5, STORAGE_USAGE_PCT: 78.9, UPTIME_PCT: 99.87,
  },
  {
    NODE_ID: 4, RACK_ID: 2, HOSTNAME: "srv-storage-002", IP_ADDRESS: "10.0.1.21",
    NODE_TYPE: "STORAGE", STATUS: "MAINTENANCE", CPU_CORES: 16, RAM_GB: 128,
    STORAGE_TB: 500, OS: "RHEL 9.2",
    RACK_UNIT_START: 5, RACK_UNIT_END: 8, REGISTERED_AT: daysAgo(198),
    CPU_USAGE_PCT: 5.1, RAM_USAGE_PCT: 12.2, STORAGE_USAGE_PCT: 63.4, UPTIME_PCT: 98.52,
  },
  {
    NODE_ID: 5, RACK_ID: 3, HOSTNAME: "net-core-001", IP_ADDRESS: "10.0.0.1",
    NODE_TYPE: "NETWORK", STATUS: "ACTIVE", CPU_CORES: 8, RAM_GB: 32,
    STORAGE_TB: 1, OS: "Cisco IOS XE 17.6",
    RACK_UNIT_START: 1, RACK_UNIT_END: 1, REGISTERED_AT: daysAgo(365),
    CPU_USAGE_PCT: 31.7, RAM_USAGE_PCT: 45.0, STORAGE_USAGE_PCT: 12.1, UPTIME_PCT: 100.0,
  },
  {
    NODE_ID: 6, RACK_ID: 3, HOSTNAME: "srv-hyp-001", IP_ADDRESS: "10.0.1.30",
    NODE_TYPE: "HYPERVISOR", STATUS: "ACTIVE", CPU_CORES: 128, RAM_GB: 1024,
    STORAGE_TB: 50, OS: "VMware ESXi 8.0",
    RACK_UNIT_START: 2, RACK_UNIT_END: 3, REGISTERED_AT: daysAgo(150),
    CPU_USAGE_PCT: 61.2, RAM_USAGE_PCT: 83.6, STORAGE_USAGE_PCT: 55.3, UPTIME_PCT: 99.92,
  },
  {
    NODE_ID: 7, RACK_ID: 3, HOSTNAME: "srv-hyp-002", IP_ADDRESS: "10.0.1.31",
    NODE_TYPE: "HYPERVISOR", STATUS: "ACTIVE", CPU_CORES: 128, RAM_GB: 1024,
    STORAGE_TB: 50, OS: "VMware ESXi 8.0",
    RACK_UNIT_START: 4, RACK_UNIT_END: 5, REGISTERED_AT: daysAgo(148),
    CPU_USAGE_PCT: 38.5, RAM_USAGE_PCT: 67.2, STORAGE_USAGE_PCT: 49.8, UPTIME_PCT: 99.97,
  },
  {
    NODE_ID: 8, RACK_ID: 4, HOSTNAME: "srv-compute-003", IP_ADDRESS: "10.0.1.12",
    NODE_TYPE: "COMPUTE", STATUS: "PROVISIONING", CPU_CORES: 96, RAM_GB: 768,
    STORAGE_TB: 30, OS: "Ubuntu 24.04 LTS",
    RACK_UNIT_START: 1, RACK_UNIT_END: 2, REGISTERED_AT: daysAgo(2),
    CPU_USAGE_PCT: 0, RAM_USAGE_PCT: 0, STORAGE_USAGE_PCT: 0, UPTIME_PCT: 0,
  },
];

// ── Capacity Metrics (used by node detail) ────────────────────────────────────
export const MOCK_CAPACITY = {
  1: [
    { MEASURED_AT: hoursAgo(24), CPU_USAGE_PCT: 65.2, RAM_USAGE_PCT: 52.1, STORAGE_USAGE_PCT: 40.1, NETWORK_IN_MBPS: 820, NETWORK_OUT_MBPS: 470 },
    { MEASURED_AT: hoursAgo(18), CPU_USAGE_PCT: 70.1, RAM_USAGE_PCT: 55.4, STORAGE_USAGE_PCT: 40.5, NETWORK_IN_MBPS: 910, NETWORK_OUT_MBPS: 520 },
    { MEASURED_AT: hoursAgo(12), CPU_USAGE_PCT: 80.5, RAM_USAGE_PCT: 61.3, STORAGE_USAGE_PCT: 41.0, NETWORK_IN_MBPS: 1050, NETWORK_OUT_MBPS: 600 },
    { MEASURED_AT: hoursAgo(6),  CPU_USAGE_PCT: 68.9, RAM_USAGE_PCT: 57.8, STORAGE_USAGE_PCT: 41.1, NETWORK_IN_MBPS: 880, NETWORK_OUT_MBPS: 490 },
    { MEASURED_AT: hoursAgo(1),  CPU_USAGE_PCT: 72.4, RAM_USAGE_PCT: 58.1, STORAGE_USAGE_PCT: 41.2, NETWORK_IN_MBPS: 930, NETWORK_OUT_MBPS: 510 },
  ],
};

// ── Incidents ─────────────────────────────────────────────────────────────────
export const MOCK_INCIDENTS = [
  {
    INCIDENT_ID: 1001, NODE_ID: 3, NODE_HOSTNAME: "srv-storage-001",
    TITLE: "NVMe array degraded — RAID rebuild in progress",
    SEVERITY: "P1", STATUS: "OPEN",
    RAISED_AT: hoursAgo(3), RESOLVED_AT: null,
    DESCRIPTION: "RAID-6 array on bay 4 has two failed drives. Rebuild initiated. ETA 4h.",
    ASSIGNED_TO: "alice@dcims.io", TAGS: ["storage", "hardware"],
  },
  {
    INCIDENT_ID: 1002, NODE_ID: 4, NODE_HOSTNAME: "srv-storage-002",
    TITLE: "Scheduled maintenance — firmware upgrade KB23944",
    SEVERITY: "P3", STATUS: "OPEN",
    RAISED_AT: hoursAgo(8), RESOLVED_AT: null,
    DESCRIPTION: "Firmware update to patch CVE-2024-38213. Node placed in maintenance window.",
    ASSIGNED_TO: "bob@dcims.io", TAGS: ["maintenance", "firmware"],
  },
  {
    INCIDENT_ID: 1003, NODE_ID: 6, NODE_HOSTNAME: "srv-hyp-001",
    TITLE: "Memory pressure — 83 % RAM utilisation exceeded SLA threshold",
    SEVERITY: "P2", STATUS: "OPEN",
    RAISED_AT: hoursAgo(1), RESOLVED_AT: null,
    DESCRIPTION: "Hypervisor RAM utilisation has been above 80 % for > 30 min. Migration of 2 VMs recommended.",
    ASSIGNED_TO: "charlie@dcims.io", TAGS: ["performance", "vm"],
  },
  {
    INCIDENT_ID: 1004, NODE_ID: 1, NODE_HOSTNAME: "srv-compute-001",
    TITLE: "High CPU spike resolved — root cause: batch job overflow",
    SEVERITY: "P2", STATUS: "RESOLVED",
    RAISED_AT: daysAgo(2), RESOLVED_AT: daysAgo(1),
    DESCRIPTION: "CPU reached 98 % due to uncontrolled batch job. Job throttled. Normal operations restored.",
    ASSIGNED_TO: "alice@dcims.io", TAGS: ["performance", "cpu"],
  },
  {
    INCIDENT_ID: 1005, NODE_ID: 5, NODE_HOSTNAME: "net-core-001",
    TITLE: "BGP session flap — upstream ISP maintenance",
    SEVERITY: "P1", STATUS: "RESOLVED",
    RAISED_AT: daysAgo(5), RESOLVED_AT: daysAgo(5),
    DESCRIPTION: "Brief BGP session reset caused 4-minute partial outage. ISP confirmed upstream maintenance.",
    ASSIGNED_TO: "dave@dcims.io", TAGS: ["network", "bgp"],
  },
  {
    INCIDENT_ID: 1006, NODE_ID: 2, NODE_HOSTNAME: "srv-compute-002",
    TITLE: "SSL certificate expiry warning — renew within 7 days",
    SEVERITY: "P4", STATUS: "OPEN",
    RAISED_AT: daysAgo(1), RESOLVED_AT: null,
    DESCRIPTION: "TLS cert for internal API endpoint expires in 7 days. Auto-renewal via cert-manager failed.",
    ASSIGNED_TO: "bob@dcims.io", TAGS: ["security", "tls"],
  },
];

// ── SLAs ──────────────────────────────────────────────────────────────────────
export const MOCK_SLAS = [
  {
    SLA_ID: 201, CLIENT_NAME: "Acme Corp", NODE_ID: 1, NODE_HOSTNAME: "srv-compute-001",
    UPTIME_TARGET_PCT: 99.9, COMPLIANCE_PCT: 99.95,
    PENALTY_ETH: 0.5, RESPONSE_TIME_MS: 200, BREACH_COUNT: 0,
    SLA_STATUS: "ACTIVE", START_DATE: daysAgo(90), END_DATE: future(275),
    CONTRACT_TX_HASH: "0x4e8a2b7f1c3d960e5a741b8c29f3a6e71582b4d9301c7a8e2f6b5d93074e1a2c",
    IPFS_CID: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco",
  },
  {
    SLA_ID: 202, CLIENT_NAME: "GlobalBank Ltd", NODE_ID: 6, NODE_HOSTNAME: "srv-hyp-001",
    UPTIME_TARGET_PCT: 99.99, COMPLIANCE_PCT: 99.92,
    PENALTY_ETH: 2.0, RESPONSE_TIME_MS: 100, BREACH_COUNT: 1,
    SLA_STATUS: "ACTIVE", START_DATE: daysAgo(120), END_DATE: future(245),
    CONTRACT_TX_HASH: "0x8c1f54e2a7b930d6e2b851c3a7f94d28f63a194b72c8e51f07d3a9b628e45c1d",
    IPFS_CID: null,
  },
  {
    SLA_ID: 203, CLIENT_NAME: "Nexus AI", NODE_ID: 7, NODE_HOSTNAME: "srv-hyp-002",
    UPTIME_TARGET_PCT: 99.5, COMPLIANCE_PCT: 99.97,
    PENALTY_ETH: 0.3, RESPONSE_TIME_MS: 300, BREACH_COUNT: 0,
    SLA_STATUS: "ACTIVE", START_DATE: daysAgo(60), END_DATE: future(305),
    CONTRACT_TX_HASH: "0x2a7e39cf5d81b4069c3f762891d5a4e3b9170fd2e83c6a29f1e4b72d3055a8f4",
    IPFS_CID: "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",
  },
  {
    SLA_ID: 204, CLIENT_NAME: "Omega Logistics", RACK_ID: 1, RACK_LABEL: "R-01-A",
    UPTIME_TARGET_PCT: 99.0, COMPLIANCE_PCT: 97.3,
    PENALTY_ETH: 0.1, RESPONSE_TIME_MS: 500, BREACH_COUNT: 3,
    SLA_STATUS: "BREACHED", START_DATE: daysAgo(200), END_DATE: future(165),
    CONTRACT_TX_HASH: null, IPFS_CID: null,
  },
  {
    SLA_ID: 205, CLIENT_NAME: "StartupXYZ", NODE_ID: 2, NODE_HOSTNAME: "srv-compute-002",
    UPTIME_TARGET_PCT: 99.5, COMPLIANCE_PCT: 100.0,
    PENALTY_ETH: 0.2, RESPONSE_TIME_MS: 250, BREACH_COUNT: 0,
    SLA_STATUS: "ACTIVE", START_DATE: daysAgo(30), END_DATE: future(335),
    CONTRACT_TX_HASH: "0x6b349dca2e170b83c51f984d6e20a9cb1f74e2d8341ba07a65c894f35e8d21fb",
    IPFS_CID: null,
  },
  {
    SLA_ID: 206, CLIENT_NAME: "RetailMax", NODE_ID: 3, NODE_HOSTNAME: "srv-storage-001",
    UPTIME_TARGET_PCT: 99.0, COMPLIANCE_PCT: 98.87,
    PENALTY_ETH: 0.15, RESPONSE_TIME_MS: 400, BREACH_COUNT: 1,
    SLA_STATUS: "ACTIVE", START_DATE: daysAgo(180), END_DATE: future(185),
    CONTRACT_TX_HASH: "0x3d9f2c4e7a1b508d6c43f875e2918a7b40c61d3e29fb7504a98c3e2d1b670a5c",
    IPFS_CID: null,
  },
];

// ── Config Snapshots ──────────────────────────────────────────────────────────
export const MOCK_CONFIGS = {
  1: [
    {
      SNAPSHOT_ID: 3001, NODE_ID: 1, SNAPSHOT_LABEL: "post-kernel-6.8-upgrade",
      IPFS_CID: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco",
      FILE_SIZE_BYTES: 48320, MIME_TYPE: "application/gzip",
      TAKEN_BY: "admin@dcims.io", TAKEN_AT: daysAgo(3),
      TX_HASH: "0x1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809",
    },
    {
      SNAPSHOT_ID: 3002, NODE_ID: 1, SNAPSHOT_LABEL: "baseline-2025-q1",
      IPFS_CID: "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",
      FILE_SIZE_BYTES: 47100, MIME_TYPE: "application/gzip",
      TAKEN_BY: "alice@dcims.io", TAKEN_AT: daysAgo(90),
      TX_HASH: null,
    },
  ],
  3: [
    {
      SNAPSHOT_ID: 3003, NODE_ID: 3, SNAPSHOT_LABEL: "storage-tuning-v3",
      IPFS_CID: "QmZbj5c8Wh4RpGExQEZuZYZJkFyBmNjMLvEPyaLUEj3hVp",
      FILE_SIZE_BYTES: 62100, MIME_TYPE: "application/gzip",
      TAKEN_BY: "admin@dcims.io", TAKEN_AT: daysAgo(7),
      TX_HASH: "0x9f8e7d6c5b4a3021a0f9e8d7c6b5a4030f2e1d0c9b8a7060f5e4d3c2b1a09f8",
    },
  ],
};

// ── Audit Log ─────────────────────────────────────────────────────────────────
export const MOCK_AUDIT = [
  { AUDIT_ID: 9001, ACTION: "NODE_STATUS_CHANGED", ENTITY_TYPE: "NODE", ENTITY_ID: 4, PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: hoursAgo(6), OLD_VALUE: "ACTIVE", NEW_VALUE: "MAINTENANCE", IP_ADDRESS: "10.0.0.50" },
  { AUDIT_ID: 9002, ACTION: "SLA_BREACH_RECORDED",  ENTITY_TYPE: "SLA",  ENTITY_ID: 204, PERFORMED_BY: "system",          PERFORMED_AT: hoursAgo(8), OLD_VALUE: "0", NEW_VALUE: "3", IP_ADDRESS: "10.0.0.1" },
  { AUDIT_ID: 9003, ACTION: "INCIDENT_CREATED",     ENTITY_TYPE: "INCIDENT", ENTITY_ID: 1001, PERFORMED_BY: "system",    PERFORMED_AT: hoursAgo(3), OLD_VALUE: null, NEW_VALUE: "P1/OPEN", IP_ADDRESS: "10.0.0.1" },
  { AUDIT_ID: 9004, ACTION: "CONFIG_SNAPSHOT_TAKEN",ENTITY_TYPE: "NODE", ENTITY_ID: 1,    PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: daysAgo(3), OLD_VALUE: null, NEW_VALUE: "QmXoyp…", IP_ADDRESS: "10.0.0.50" },
  { AUDIT_ID: 9005, ACTION: "SLA_CREATED",          ENTITY_TYPE: "SLA",  ENTITY_ID: 205,  PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: daysAgo(30), OLD_VALUE: null, NEW_VALUE: "ACTIVE", IP_ADDRESS: "10.0.0.50" },
  { AUDIT_ID: 9006, ACTION: "INCIDENT_RESOLVED",    ENTITY_TYPE: "INCIDENT", ENTITY_ID: 1004, PERFORMED_BY: "alice@dcims.io", PERFORMED_AT: daysAgo(1), OLD_VALUE: "OPEN", NEW_VALUE: "RESOLVED", IP_ADDRESS: "10.0.0.51" },
  { AUDIT_ID: 9007, ACTION: "NODE_REGISTERED",      ENTITY_TYPE: "NODE", ENTITY_ID: 8,    PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: daysAgo(2), OLD_VALUE: null, NEW_VALUE: "PROVISIONING", IP_ADDRESS: "10.0.0.50" },
  { AUDIT_ID: 9008, ACTION: "LOGIN",                ENTITY_TYPE: "USER", ENTITY_ID: null, PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: minsAgo(5), OLD_VALUE: null, NEW_VALUE: null, IP_ADDRESS: "10.0.0.50" },
  { AUDIT_ID: 9009, ACTION: "INCIDENT_CREATED",     ENTITY_TYPE: "INCIDENT", ENTITY_ID: 1006, PERFORMED_BY: "system",    PERFORMED_AT: daysAgo(1), OLD_VALUE: null, NEW_VALUE: "P4/OPEN", IP_ADDRESS: "10.0.0.1" },
  { AUDIT_ID: 9010, ACTION: "SLA_CONTRACT_DEPLOYED",ENTITY_TYPE: "SLA",  ENTITY_ID: 201,  PERFORMED_BY: "admin@dcims.io", PERFORMED_AT: daysAgo(90), OLD_VALUE: null, NEW_VALUE: "0x4e8a…", IP_ADDRESS: "10.0.0.50" },
];

// ── Reports ───────────────────────────────────────────────────────────────────
export const MOCK_CAPACITY_REPORT = [
  { RACK_LABEL: "R-01-A", TOTAL_NODES: 2, AVG_CPU_PCT: 58.6, AVG_RAM_PCT: 64.7, AVG_STORAGE_PCT: 37.4, PEAK_CPU_PCT: 98.1 },
  { RACK_LABEL: "R-01-B", TOTAL_NODES: 2, AVG_CPU_PCT: 11.7, AVG_RAM_PCT: 22.4, AVG_STORAGE_PCT: 71.2, PEAK_CPU_PCT: 18.3 },
  { RACK_LABEL: "R-02-A", TOTAL_NODES: 3, AVG_CPU_PCT: 43.8, AVG_RAM_PCT: 65.3, AVG_STORAGE_PCT: 39.1, PEAK_CPU_PCT: 80.5 },
  { RACK_LABEL: "R-02-B", TOTAL_NODES: 1, AVG_CPU_PCT: 0.0,  AVG_RAM_PCT: 0.0,  AVG_STORAGE_PCT: 0.0,  PEAK_CPU_PCT: 0.0  },
];

export const MOCK_UPTIME_REPORT = MOCK_NODES.map((n) => ({
  NODE_ID: n.NODE_ID, HOSTNAME: n.HOSTNAME, NODE_TYPE: n.NODE_TYPE,
  UPTIME_PCT: n.UPTIME_PCT, DOWNTIME_HOURS: parseFloat(((100 - n.UPTIME_PCT) / 100 * 24 * 30).toFixed(2)),
  INCIDENT_COUNT: MOCK_INCIDENTS.filter((i) => i.NODE_ID === n.NODE_ID).length,
}));

export const MOCK_INCIDENT_REPORT = [
  { MONTH: "Nov 2024", P1: 0, P2: 1, P3: 2, P4: 3, TOTAL: 6, AVG_RESOLUTION_HRS: 4.2 },
  { MONTH: "Dec 2024", P1: 1, P2: 0, P3: 3, P4: 2, TOTAL: 6, AVG_RESOLUTION_HRS: 8.7 },
  { MONTH: "Jan 2025", P1: 0, P2: 2, P3: 1, P4: 4, TOTAL: 7, AVG_RESOLUTION_HRS: 3.1 },
  { MONTH: "Feb 2025", P1: 2, P2: 1, P3: 2, P4: 1, TOTAL: 6, AVG_RESOLUTION_HRS: 12.5 },
  { MONTH: "Mar 2025", P1: 0, P2: 0, P3: 3, P4: 5, TOTAL: 8, AVG_RESOLUTION_HRS: 1.8 },
  { MONTH: "Apr 2025", P1: 1, P2: 1, P3: 1, P4: 1, TOTAL: 4, AVG_RESOLUTION_HRS: 3.5 },
];

// ── Alert Store seed data ─────────────────────────────────────────────────────
export const MOCK_ALERTS = [
  { ALERT_ID: 7001, NODE_ID: 3, NODE_HOSTNAME: "srv-storage-001", SEVERITY: "CRITICAL", MESSAGE: "RAID array degraded — drive failure detected", CREATED_AT: hoursAgo(3), ACK: false },
  { ALERT_ID: 7002, NODE_ID: 6, NODE_HOSTNAME: "srv-hyp-001",     SEVERITY: "WARNING",  MESSAGE: "RAM utilisation > 80 % for 30 minutes", CREATED_AT: hoursAgo(1), ACK: false },
  { ALERT_ID: 7003, NODE_ID: 2, NODE_HOSTNAME: "srv-compute-002", SEVERITY: "INFO",     MESSAGE: "SSL certificate expires in less than 7 days", CREATED_AT: daysAgo(1), ACK: true },
  { ALERT_ID: 7004, NODE_ID: 1, NODE_HOSTNAME: "srv-compute-001", SEVERITY: "WARNING",  MESSAGE: "CPU > 70 % sustained for 15 minutes", CREATED_AT: hoursAgo(2), ACK: false },
];

// ── Mock API responder ────────────────────────────────────────────────────────
/** Wraps mock data to match the axios `res.data` shape used by oracleApi.js */
export function mockResponse(data) {
  return Promise.resolve({ data });
}

/** Simulates a slight async delay (50-150 ms) */
export function mockDelay(data) {
  return new Promise((resolve) =>
    setTimeout(() => resolve({ data }), 50 + Math.random() * 100)
  );
}
