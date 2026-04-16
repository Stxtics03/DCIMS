import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { Server, Cpu, MemoryStick, HardDrive, ArrowLeft } from "lucide-react";
import { nodesApi, incidentsApi, reportsApi } from "../lib/oracleApi";
import { supabase } from "../lib/supabaseClient";
import { useAuthStore } from "../store/authStore";
import { useSupabaseRealtime } from "../hooks/useSupabaseRealtime";
import { formatDate, formatPct, getStatusClass, getSeverityClass, timeAgo } from "../utils/format";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";

const TABS = ["Metrics", "Incidents", "SLAs", "Config Snapshots"];

export function NodeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuthStore();

  const [tab, setTab]       = useState("Metrics");
  const [node, setNode]     = useState(null);
  const [history, setHistory] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [slas, setSlas]     = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    nodesApi.get(id).then(({ data }) => {
      // API returns { node, capacityHistory, slas } in both mock and live mode
      setNode(data?.node ?? data);
      setHistory(data?.capacityHistory || []);
      setSlas(data?.slas || []);
    }).catch(console.error).finally(() => setLoading(false));

    incidentsApi.listAll({ node_id: id }).then(({ data }) => setIncidents(data || []));

    if (MOCK_MODE) {
      // Use mock capacity data for the chart
      reportsApi.nodeCapacity(id).then(({ data }) => {
        const mapped = (data || []).map((m) => ({
          recorded_at: m.MEASURED_AT, cpu_pct: m.CPU_USAGE_PCT,
          ram_pct: m.RAM_USAGE_PCT, storage_pct: m.STORAGE_USAGE_PCT,
        }));
        setMetrics(mapped);
      });
    } else {
      // Load last 24h capacity from Supabase
      const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
      supabase.from("capacity_metrics")
        .select("cpu_pct,ram_pct,storage_pct,bandwidth_mbps,recorded_at")
        .eq("node_id", id)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: true })
        .limit(1440)
        .then(({ data }) => setMetrics(data || []));
    }
  }, [id]);

  // Live metric append
  useSupabaseRealtime({
    table: "capacity_metrics",
    filter: { column: "node_id", value: id },
    onInsert: (payload) => {
      setMetrics((prev) => [...prev.slice(-1439), payload.new]);
    },
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!node) {
    return (
      <div className="card p-12 text-center text-slate-500">
        <Server size={32} className="mx-auto mb-3 opacity-30" />
        <p>Node not found</p>
      </div>
    );
  }

  const hostname = node.HOSTNAME ?? node.hostname;
  const status   = node.STATUS   ?? node.status;
  const ip       = node.IP_ADDRESS ?? node.ip_address;
  const os       = node.OS ?? node.os;
  const rackLabel = node.RACK_LABEL ?? node.rack_label;
  const dcName    = node.DC_NAME ?? node.dc_name;
  const cpuCores  = node.CPU_CORES ?? node.cpu_cores;
  const ramGb     = node.RAM_GB ?? node.ram_gb;
  const storageTb = node.STORAGE_TB ?? node.storage_tb;
  const nodeType  = node.NODE_TYPE ?? node.node_type;
  const commAt    = node.COMMISSIONED_AT ?? node.commissioned_at;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Back + Header */}
      <div className="card p-6">
        <button
          onClick={() => navigate(-1)}
          className="btn-ghost btn-sm mb-4 -ml-2"
        >
          <ArrowLeft size={14} /> Back
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-900/30 border border-blue-800/30 flex items-center justify-center">
              <Server size={24} className="text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-xl font-bold text-white font-mono">{hostname}</h1>
                <span className={getStatusClass(status)}>{status}</span>
                <span className="badge bg-slate-700/60 text-slate-300 border-slate-600/50">{nodeType}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span>{ip}</span>
                <span>·</span>
                <span>{rackLabel} · {dcName}</span>
                {os && <><span>·</span><span>{os}</span></>}
                {commAt && <><span>·</span><span>Commissioned {formatDate(commAt)}</span></>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-4 text-xs text-slate-400 bg-slate-900/60 rounded-lg px-4 py-2 border border-slate-800">
              <span className="flex items-center gap-1.5"><Cpu size={12} />{cpuCores} cores</span>
              <span className="flex items-center gap-1.5"><MemoryStick size={12} />{ramGb} GB</span>
              <span className="flex items-center gap-1.5"><HardDrive size={12} />{storageTb} TB</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-900 rounded-xl p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
              tab === t
                ? "bg-surface-800 text-slate-100 shadow-sm"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === "Metrics" && (
        <div className="space-y-4">
          <div className="card p-6">
            <h3 className="text-sm font-semibold text-slate-300 mb-4">24-Hour Utilisation</h3>
            {metrics.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-slate-500 text-sm">
                No metrics in the last 24 hours
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={metrics} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis
                    dataKey="recorded_at"
                    tickFormatter={(v) => new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    interval="preserveStartEnd"
                  />
                  <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "8px" }}
                    labelFormatter={(v) => new Date(v).toLocaleString("en-IN")}
                    formatter={(v) => `${v?.toFixed(1)}%`}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Line type="monotone" dataKey="cpu_pct"     name="CPU"     stroke="#3b82f6" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="ram_pct"     name="RAM"     stroke="#8b5cf6" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="storage_pct" name="Storage" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* 30-day history table */}
          {history.length > 0 && (
            <div className="card">
              <div className="p-4 border-b border-slate-800">
                <h3 className="text-sm font-semibold text-slate-300">30-Day Daily Averages</h3>
              </div>
              <div className="table-wrapper rounded-none rounded-b-xl">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th><th>CPU %</th><th>RAM %</th><th>Storage %</th><th>Bandwidth</th><th>Uptime</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.slice(0, 30).map((row) => (
                      <tr key={row.SNAPSHOT_DATE ?? row.snapshot_date}>
                        <td className="font-mono text-xs">{formatDate(row.SNAPSHOT_DATE ?? row.snapshot_date)}</td>
                        <td>{formatPct(row.AVG_CPU_PCT ?? row.avg_cpu_pct)}</td>
                        <td>{formatPct(row.AVG_RAM_PCT ?? row.avg_ram_pct)}</td>
                        <td>{formatPct(row.AVG_STORAGE_PCT ?? row.avg_storage_pct)}</td>
                        <td>{row.AVG_BANDWIDTH_MBPS ?? row.avg_bandwidth_mbps} Mbps</td>
                        <td>{row.UPTIME_MINUTES ?? row.uptime_minutes}m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "Incidents" && (
        <div className="card">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-300">Incident History</h3>
          </div>
          <div className="table-wrapper rounded-none rounded-b-xl">
            <table className="data-table">
              <thead>
                <tr><th>Severity</th><th>Title</th><th>Status</th><th>Raised</th><th>Resolved</th></tr>
              </thead>
              <tbody>
                {incidents.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-slate-500 py-8">No incidents</td></tr>
                ) : (
                  incidents.map((i) => (
                    <tr key={i.INCIDENT_ID ?? i.incident_id}>
                      <td><span className={getSeverityClass(i.SEVERITY ?? i.severity)}>{i.SEVERITY ?? i.severity}</span></td>
                      <td className="max-w-xs truncate">{i.TITLE ?? i.title}</td>
                      <td><span className="badge bg-slate-700/50 text-slate-300 border-slate-600/30">{i.STATUS ?? i.status}</span></td>
                      <td className="whitespace-nowrap text-xs">{timeAgo(i.RAISED_AT ?? i.raised_at)}</td>
                      <td className="text-xs">{(i.RESOLVED_AT ?? i.resolved_at) ? timeAgo(i.RESOLVED_AT ?? i.resolved_at) : "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "SLAs" && (
        <div className="card">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-300">Associated SLAs</h3>
          </div>
          <div className="table-wrapper rounded-none rounded-b-xl">
            <table className="data-table">
              <thead>
                <tr><th>Client</th><th>Target Uptime</th><th>Status</th><th>Expiry</th></tr>
              </thead>
              <tbody>
                {slas.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-slate-500 py-8">No SLAs for this node</td></tr>
                ) : (
                  slas.map((s) => (
                    <tr key={s.SLA_ID ?? s.sla_id}>
                      <td>{s.CLIENT_NAME ?? s.client_name}</td>
                      <td>{formatPct(s.UPTIME_TARGET_PCT ?? s.uptime_target_pct)}</td>
                      <td><span className="badge bg-green-900/40 text-green-300 border-green-700/30">{s.STATUS ?? s.status}</span></td>
                      <td className="text-xs">{formatDate(s.END_DATE ?? s.end_date)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "Config Snapshots" && (
        <div className="card p-6 text-center text-slate-500">
          <p className="text-sm">View config snapshots on the</p>
          <button onClick={() => navigate("/configs")} className="btn-primary btn-sm mt-3">
            Config Snapshots page
          </button>
        </div>
      )}
    </div>
  );
}
