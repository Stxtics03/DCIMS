import { useEffect, useState } from "react";
import { useNodeStore } from "../store/nodeStore";
import { useIncidentStore } from "../store/incidentStore";
import { useAlertStore } from "../store/alertStore";
import { useSupabaseRealtime, useSupabaseBroadcast } from "../hooks/useSupabaseRealtime";
import { slasApi } from "../lib/oracleApi";
import { NodeCard } from "../components/nodes/NodeCard";
import { showToast } from "../components/alerts/AlertToast";
import {
  Server, Activity, AlertTriangle, Shield, TrendingUp, TrendingDown,
  RefreshCw, AlertCircle, Clock,
} from "lucide-react";
import { formatPct, getSeverityClass, timeAgo } from "../utils/format";

export function Dashboard() {
  const { nodes, loading: nodesLoading, fetchNodes } = useNodeStore();
  const { incidents, fetchIncidents } = useIncidentStore();
  const { addAlert } = useAlertStore();
  const [slaStats, setSlaStats] = useState({ total: 0, compliance: 0 });

  useEffect(() => {
    fetchNodes();
    fetchIncidents();
    slasApi.list().then((res) => {
      const slas = res?.data || [];
      const avgCompliance = slas.length
        ? slas.reduce((acc, s) => acc + (s.COMPLIANCE_PCT ?? s.compliance_pct ?? 100), 0) / slas.length
        : 100;
      setSlaStats({ total: slas.length, compliance: avgCompliance });
    }).catch(() => {});
  }, []);

  // Realtime new alerts → toast notification
  useSupabaseRealtime({
    table: "alerts",
    onInsert: (payload) => {
      const a = payload.new;
      addAlert(a);
      showToast(a.message, a.severity === "CRITICAL" ? "CRITICAL" : "WARNING");
    },
  });

  // P1 incident broadcast → full-screen-style banner
  useSupabaseBroadcast({
    channel: "incidents",
    event: "P1_INCIDENT",
    onEvent: ({ payload }) => {
      showToast(
        `🚨 P1 INCIDENT: ${payload.title}`,
        "CRITICAL",
        0 // no auto-dismiss for P1
      );
    },
  });

  const activeNodes = nodes.filter(
    (n) => (n.STATUS ?? n.status) === "ACTIVE"
  );
  const openP1P2 = incidents.filter(
    (i) => ["P1", "P2"].includes(i.SEVERITY ?? i.severity)
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          id="stat-total-nodes"
          label="Total Nodes"
          value={nodes.length}
          icon={<Server size={20} />}
          color="blue"
          loading={nodesLoading}
        />
        <StatCard
          id="stat-active-nodes"
          label="Active Nodes"
          value={activeNodes.length}
          icon={<Activity size={20} />}
          color="green"
          badge={nodes.length ? `${Math.round(activeNodes.length / nodes.length * 100)}%` : null}
          loading={nodesLoading}
        />
        <StatCard
          id="stat-open-incidents"
          label="Open Incidents"
          value={incidents.length}
          icon={<AlertTriangle size={20} />}
          color={incidents.length > 0 ? "red" : "green"}
          badge={openP1P2.length > 0 ? `${openP1P2.length} P1/P2` : null}
        />
        <StatCard
          id="stat-sla-compliance"
          label="SLA Compliance"
          value={formatPct(slaStats.compliance, 1)}
          icon={<Shield size={20} />}
          color={slaStats.compliance >= 99 ? "green" : slaStats.compliance >= 97 ? "yellow" : "red"}
          badge={`${slaStats.total} SLAs`}
        />
      </div>

      {/* Node grid */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-300">Infrastructure Grid</h2>
          <button
            onClick={fetchNodes}
            className="btn-ghost btn-sm gap-1.5"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
        </div>

        {nodesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card p-4 h-48 animate-pulse">
                <div className="h-4 bg-slate-700 rounded w-2/3 mb-3" />
                <div className="h-3 bg-slate-800 rounded w-1/2 mb-6" />
                <div className="space-y-2">
                  {[1,2,3].map((j) => <div key={j} className="h-2 bg-slate-800 rounded" />)}
                </div>
              </div>
            ))}
          </div>
        ) : nodes.length === 0 ? (
          <div className="card p-12 text-center text-slate-500">
            <Server size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">No nodes registered yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {nodes.map((node) => (
              <NodeCard key={node.NODE_ID ?? node.node_id} node={node} />
            ))}
          </div>
        )}
      </section>

      {/* Bottom row: Recent alerts + Open P1/P2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Open critical incidents */}
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <AlertCircle size={15} className="text-red-400" />
            Critical Incidents
          </h3>
          <div className="space-y-2">
            {openP1P2.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">No P1/P2 incidents — all clear 🎉</p>
            ) : (
              openP1P2.slice(0, 5).map((inc) => (
                <div
                  key={inc.INCIDENT_ID ?? inc.incident_id}
                  className="flex items-start gap-3 p-3 rounded-lg bg-slate-900/60 border border-slate-800"
                >
                  <span className={getSeverityClass(inc.SEVERITY ?? inc.severity)}>
                    {inc.SEVERITY ?? inc.severity}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-200 truncate">
                      {inc.TITLE ?? inc.title}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock size={9} />
                        {timeAgo(inc.RAISED_AT ?? inc.raised_at)}
                      </span>
                      {(inc.NODE_HOSTNAME ?? inc.node_hostname) && (
                        <span className="font-mono">{inc.NODE_HOSTNAME ?? inc.node_hostname}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Infrastructure health summary */}
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
            <TrendingUp size={15} className="text-blue-400" />
            Infrastructure Health
          </h3>
          <div className="space-y-3">
            <HealthRow label="Nodes Active" value={activeNodes.length} total={nodes.length} color="green" />
            <HealthRow
              label="Nodes in Maintenance"
              value={nodes.filter((n) => (n.STATUS ?? n.status) === "MAINTENANCE").length}
              total={nodes.length}
              color="amber"
            />
            <HealthRow
              label="SLA Compliance"
              value={Math.round(slaStats.compliance)}
              total={100}
              color={slaStats.compliance >= 99 ? "green" : "amber"}
              suffix="%"
            />
            <HealthRow
              label="Incidents Resolved Today"
              value={incidents.filter((i) => (i.STATUS ?? i.status) === "RESOLVED").length}
              total={Math.max(1, incidents.length)}
              color="blue"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ id, label, value, icon, color, badge, loading }) {
  const colors = {
    blue:   { bg: "from-blue-900/40 to-blue-900/10", icon: "text-blue-400", border: "border-blue-800/30" },
    green:  { bg: "from-green-900/40 to-green-900/10", icon: "text-green-400", border: "border-green-800/30" },
    red:    { bg: "from-red-900/40 to-red-900/10", icon: "text-red-400", border: "border-red-800/30" },
    yellow: { bg: "from-amber-900/40 to-amber-900/10", icon: "text-amber-400", border: "border-amber-800/30" },
  };
  const c = colors[color] || colors.blue;

  return (
    <div id={id} className={`card p-5 bg-gradient-to-br ${c.bg} border ${c.border}`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl bg-slate-900/60 flex items-center justify-center ${c.icon}`}>
          {icon}
        </div>
        {badge && (
          <span className="text-[10px] text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700">
            {badge}
          </span>
        )}
      </div>
      {loading ? (
        <div className="h-8 bg-slate-700/50 rounded animate-pulse w-16 mb-1" />
      ) : (
        <p className="text-2xl font-bold text-white">{value}</p>
      )}
      <p className="text-xs text-slate-400 mt-1">{label}</p>
    </div>
  );
}

function HealthRow({ label, value, total, color, suffix = "" }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  const colorMap = {
    green: "bg-green-500",
    amber: "bg-amber-500",
    blue:  "bg-blue-500",
    red:   "bg-red-500",
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-300 font-medium">{value}{suffix} / {total}{suffix}</span>
      </div>
      <div className="compliance-bar">
        <div
          className={`h-full rounded-full transition-all duration-700 ${colorMap[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
