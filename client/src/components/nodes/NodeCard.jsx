import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Server, Cpu, MemoryStick, HardDrive, Activity } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";
import { useSupabaseRealtime } from "../../hooks/useSupabaseRealtime";
import { supabase } from "../../lib/supabaseClient";
import { getStatusClass, formatPct, getMetricColor, timeAgo } from "../../utils/format";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";

export function NodeCard({ node }) {
  const navigate = useNavigate();
  const nodeId = node.NODE_ID ?? node.node_id;
  const hostname = node.HOSTNAME ?? node.hostname;
  const status = node.STATUS ?? node.status;
  const cpuCores = node.CPU_CORES ?? node.cpu_cores;
  const ramGb = node.RAM_GB ?? node.ram_gb;
  const storageTb = node.STORAGE_TB ?? node.storage_tb;
  const rackLabel = node.RACK_LABEL ?? node.rack_label;
  const dcName = node.DC_NAME ?? node.dc_name;

  // In mock mode derive metrics directly from the node object
  const mockCpu     = node.CPU_USAGE_PCT     ?? node.cpu_usage_pct     ?? 0;
  const mockRam     = node.RAM_USAGE_PCT     ?? node.ram_usage_pct     ?? 0;
  const mockStorage = node.STORAGE_USAGE_PCT ?? node.storage_usage_pct ?? 0;

  const [metrics, setMetrics] = useState(
    MOCK_MODE && mockCpu > 0
      ? [{ cpu_pct: mockCpu, ram_pct: mockRam, storage_pct: mockStorage }]
      : []
  );
  const [latest, setLatest] = useState(
    MOCK_MODE && mockCpu > 0
      ? { cpu_pct: mockCpu, ram_pct: mockRam, storage_pct: mockStorage }
      : null
  );
  const [lastHeartbeat, setLastHeartbeat] = useState(
    MOCK_MODE ? (node.REGISTERED_AT ?? node.registered_at ?? null) : null
  );

  // Load recent metrics on mount (live mode only)
  useEffect(() => {
    if (MOCK_MODE) return;
    supabase
      .from("capacity_metrics")
      .select("cpu_pct,ram_pct,storage_pct,bandwidth_mbps,recorded_at")
      .eq("node_id", nodeId)
      .order("recorded_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data?.length) {
          const reversed = [...data].reverse();
          setMetrics(reversed);
          setLatest(data[0]);
          setLastHeartbeat(data[0].recorded_at);
        }
      });
  }, [nodeId]);

  // Live metric updates via Supabase Realtime
  useSupabaseRealtime({
    table: "capacity_metrics",
    filter: { column: "node_id", value: nodeId },
    onInsert: (payload) => {
      const row = payload.new;
      setMetrics((prev) => [...prev.slice(-19), row]);
      setLatest(row);
      setLastHeartbeat(row.recorded_at);
    },
  });

  const cpu     = latest?.cpu_pct     ?? 0;
  const ram     = latest?.ram_pct     ?? 0;
  const storage = latest?.storage_pct ?? 0;

  return (
    <div
      className="card cursor-pointer hover:border-blue-700/50 hover:shadow-glow-blue group transition-all duration-200"
      onClick={() => navigate(`/nodes/${nodeId}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && navigate(`/nodes/${nodeId}`)}
      aria-label={`View details for ${hostname}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between p-4 pb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-blue-900/30 border border-blue-800/30 flex items-center justify-center shrink-0 group-hover:border-blue-700/50 transition-colors">
            <Server size={16} className="text-blue-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-100 truncate font-mono">{hostname}</p>
            <p className="text-[11px] text-slate-500 truncate">{rackLabel} · {dcName}</p>
          </div>
        </div>
        <span className={getStatusClass(status)}>
          {status === "ACTIVE" && <span className="status-dot-active" />}
          {status === "MAINTENANCE" && <span className="status-dot-maintenance" />}
          {status === "UNREACHABLE" && <span className="status-dot-unreachable" />}
          {status}
        </span>
      </div>

      {/* Sparkline chart area — last 20 data points */}
      {metrics.length > 2 && (
        <div className="px-4 pb-2 h-14">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={metrics} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`grad-${nodeId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}   />
                </linearGradient>
              </defs>
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "8px", fontSize: "11px" }}
                formatter={(v, name) => [`${v?.toFixed(1)}%`, name]}
                labelFormatter={() => ""}
              />
              <Area
                type="monotone"
                dataKey="cpu_pct"
                stroke="#3b82f6"
                strokeWidth={1.5}
                fill={`url(#grad-${nodeId})`}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Metric bars */}
      <div className="px-4 pb-4 space-y-2.5">
        <MetricRow icon={<Cpu size={11} />} label="CPU" value={cpu} />
        <MetricRow icon={<MemoryStick size={11} />} label="RAM" value={ram} />
        <MetricRow icon={<HardDrive size={11} />} label="Disk" value={storage} />
      </div>

      {/* Footer: specs + heartbeat */}
      <div className="px-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] text-slate-500">
          <span>{cpuCores}c</span>
          <span>·</span>
          <span>{ramGb}GB</span>
          <span>·</span>
          <span>{storageTb}TB</span>
        </div>
        {lastHeartbeat && (
          <div className="flex items-center gap-1 text-[10px] text-slate-600">
            <Activity size={9} />
            <span>{timeAgo(lastHeartbeat)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function MetricRow({ icon, label, value }) {
  const pct = Number(value) || 0;
  const color = getMetricColor(pct);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <span className="text-slate-600">{icon}</span>
          <span>{label}</span>
        </div>
        <span className={`text-[11px] font-medium ${pct >= 90 ? "text-red-400" : pct >= 75 ? "text-amber-400" : "text-slate-400"}`}>
          {formatPct(pct, 0)}
        </span>
      </div>
      <div className="metric-bar-track">
        <div
          className={`metric-bar-fill ${color}`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
    </div>
  );
}
