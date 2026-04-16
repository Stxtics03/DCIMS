import axios from "axios";
import { supabase } from "./supabaseClient";
import {
  MOCK_NODES, MOCK_RACKS, MOCK_INCIDENTS, MOCK_SLAS,
  MOCK_CONFIGS, MOCK_AUDIT, MOCK_CAPACITY, MOCK_CAPACITY_REPORT,
  MOCK_UPTIME_REPORT, MOCK_INCIDENT_REPORT, mockDelay,
} from "./mockData";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";
const API_BASE  = import.meta.env.VITE_API_URL || "http://localhost:4000";

// ── Live axios client ─────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

// Global error handler
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const message = err.response?.data?.error || err.message || "Request failed";
    console.error(`[API] ${err.config?.method?.toUpperCase()} ${err.config?.url}: ${message}`);
    return Promise.reject(new Error(message));
  }
);

// ── Nodes ─────────────────────────────────────────────────────────────────────
export const nodesApi = MOCK_MODE ? {
  list:         ()         => mockDelay(MOCK_NODES),
  get: (id) => {
    const node = MOCK_NODES.find((n) => n.NODE_ID === Number(id)) || null;
    const slas = MOCK_SLAS.filter((s) => s.NODE_ID === Number(id));
    const capacityHistory = (MOCK_CAPACITY[Number(id)] || []).map((m) => ({
      SNAPSHOT_DATE: m.MEASURED_AT,
      AVG_CPU_PCT: m.CPU_USAGE_PCT, AVG_RAM_PCT: m.RAM_USAGE_PCT,
      AVG_STORAGE_PCT: m.STORAGE_USAGE_PCT, AVG_BANDWIDTH_MBPS: m.NETWORK_IN_MBPS,
    }));
    return mockDelay({ node, slas, capacityHistory });
  },
  create:       (data)     => mockDelay({ ...data, NODE_ID: Date.now(), STATUS: "PROVISIONING", REGISTERED_AT: new Date().toISOString() }),
  updateStatus: (id, data) => mockDelay({ NODE_ID: id, ...data }),
} : {
  list:         ()         => api.get("/api/nodes"),
  get:          (id)       => api.get(`/api/nodes/${id}`),
  create:       (data)     => api.post("/api/nodes", data),
  updateStatus: (id, data) => api.patch(`/api/nodes/${id}/status`, data),
};

// ── Racks ─────────────────────────────────────────────────────────────────────
export const racksApi = MOCK_MODE ? {
  list: ()   => mockDelay(MOCK_RACKS),
  get:  (id) => mockDelay(MOCK_RACKS.find((r) => r.RACK_ID === Number(id)) || null),
} : {
  list: ()   => api.get("/api/racks"),
  get:  (id) => api.get(`/api/racks/${id}`),
};

// ── Incidents ─────────────────────────────────────────────────────────────────
export const incidentsApi = MOCK_MODE ? {
  listOpen: (params) => {
    let list = MOCK_INCIDENTS.filter((i) => i.STATUS !== "RESOLVED");
    if (params?.severity) list = list.filter((i) => i.SEVERITY === params.severity);
    if (params?.node_id)  list = list.filter((i) => i.NODE_ID  === Number(params.node_id));
    return mockDelay(list);
  },
  listAll: (params) => {
    let list = [...MOCK_INCIDENTS];
    if (params?.status)   list = list.filter((i) => i.STATUS   === params.status);
    if (params?.severity) list = list.filter((i) => i.SEVERITY === params.severity);
    if (params?.node_id)  list = list.filter((i) => i.NODE_ID  === Number(params.node_id));
    return mockDelay(list);
  },
  create: (data) => mockDelay({
    ...data,
    INCIDENT_ID: Date.now(),
    STATUS: "OPEN",
    RAISED_AT: new Date().toISOString(),
  }),
  update: (id, data) => mockDelay({ INCIDENT_ID: id, ...data }),
} : {
  listOpen:  (params)     => api.get("/api/incidents", { params }),
  listAll:   (params)     => api.get("/api/incidents/all", { params }),
  create:    (data)       => api.post("/api/incidents", data),
  update:    (id, data)   => api.patch(`/api/incidents/${id}`, data),
};

// ── SLAs ──────────────────────────────────────────────────────────────────────
export const slasApi = MOCK_MODE ? {
  list:      ()         => mockDelay(MOCK_SLAS),
  create:    (data)     => mockDelay({ ...data, SLA_ID: Date.now(), SLA_STATUS: "ACTIVE", COMPLIANCE_PCT: 100, BREACH_COUNT: 0 }),
  breach:    (id, data) => mockDelay({ SLA_ID: id, ...data }),
  terminate: (id)       => mockDelay({ SLA_ID: id, SLA_STATUS: "TERMINATED" }),
} : {
  list:       ()         => api.get("/api/slas"),
  create:     (data)     => api.post("/api/slas", data),
  breach:     (id, data) => api.post(`/api/slas/${id}/breach`, data),
  terminate:  (id)       => api.patch(`/api/slas/${id}/terminate`),
};

// ── Config Snapshots ───────────────────────────────────────────────────────────
export const configsApi = MOCK_MODE ? {
  list:    (nodeId) => mockDelay(MOCK_CONFIGS[nodeId] || []),
  upload:  (formData) => mockDelay({
    SNAPSHOT_ID: Date.now(),
    NODE_ID: formData.get?.("node_id"),
    SNAPSHOT_LABEL: formData.get?.("label") || "manual-snapshot",
    IPFS_CID: "QmMockCID" + Math.random().toString(36).slice(2),
    TAKEN_AT: new Date().toISOString(),
    TAKEN_BY: "admin@dcims.io",
  }),
  getBlob: (cid) => mockDelay(new Uint8Array([0x1f, 0x8b]).buffer),
} : {
  list:    (nodeId) => api.get(`/api/configs/${nodeId}`),
  upload:  (formData) => api.post("/api/configs/upload", formData, { headers: { "Content-Type": "multipart/form-data" } }),
  getBlob: (cid)    => api.get(`/api/configs/ipfs/${cid}`, { responseType: "arraybuffer" }),
};

// ── Reports ────────────────────────────────────────────────────────────────────
export const reportsApi = MOCK_MODE ? {
  capacity:  ()       => mockDelay(MOCK_CAPACITY_REPORT),
  uptime:    ()       => mockDelay(MOCK_UPTIME_REPORT),
  incidents: ()       => mockDelay(MOCK_INCIDENT_REPORT),
  sla:       (slaId)  => mockDelay(MOCK_SLAS.find((s) => s.SLA_ID === Number(slaId)) || null),
  nodeCapacity: (nodeId) => mockDelay(MOCK_CAPACITY[nodeId] || []),
} : {
  capacity:  (params) => api.get("/api/reports/capacity",  { params }),
  uptime:    (params) => api.get("/api/reports/uptime",    { params }),
  incidents: (params) => api.get("/api/reports/incidents", { params }),
  sla:       (slaId)  => api.get(`/api/reports/sla/${slaId}`),
  nodeCapacity: (nodeId) => api.get(`/api/reports/capacity/${nodeId}`),
};

// ── Audit Log ──────────────────────────────────────────────────────────────────
export const auditApi = MOCK_MODE ? {
  list: (params) => {
    let list = [...MOCK_AUDIT].sort((a, b) => new Date(b.PERFORMED_AT) - new Date(a.PERFORMED_AT));
    if (params?.entity_type) list = list.filter((e) => e.ENTITY_TYPE === params.entity_type);
    return mockDelay(list);
  },
} : {
  list: (params) => api.get("/api/audit-log", { params }),
};

export default api;
