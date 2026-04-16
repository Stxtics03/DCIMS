import React, { useState, useEffect } from "react";
import { auditApi } from "../lib/oracleApi";
import { showToast } from "../components/alerts/AlertToast";
import { timeAgo, formatDateTime } from "../utils/format";
import { ScrollText, Search, X, ChevronLeft, ChevronRight } from "lucide-react";

const ENTITY_TYPES = ["", "NODE", "SLA", "INCIDENT", "USER", "CONFIG_SNAPSHOT"];
const ACTIONS      = ["", "NODE_REGISTERED", "NODE_STATUS_CHANGED", "SLA_CREATED", "SLA_BREACH_RECORDED",
                      "SLA_CONTRACT_DEPLOYED", "INCIDENT_CREATED", "INCIDENT_RESOLVED", "CONFIG_SNAPSHOT_TAKEN", "LOGIN"];

const ACTION_COLOR = {
  NODE_REGISTERED:       "bg-green-900/40 text-green-300 border-green-700/30",
  NODE_STATUS_CHANGED:   "bg-amber-900/40 text-amber-300 border-amber-700/30",
  SLA_CREATED:           "bg-blue-900/40 text-blue-300 border-blue-700/30",
  SLA_BREACH_RECORDED:   "bg-red-900/40 text-red-300 border-red-700/30",
  SLA_CONTRACT_DEPLOYED: "bg-purple-900/40 text-purple-300 border-purple-700/30",
  INCIDENT_CREATED:      "bg-orange-900/40 text-orange-300 border-orange-700/30",
  INCIDENT_RESOLVED:     "bg-green-900/40 text-green-300 border-green-700/30",
  CONFIG_SNAPSHOT_TAKEN: "bg-cyan-900/40 text-cyan-300 border-cyan-700/30",
  LOGIN:                 "bg-slate-700/40 text-slate-300 border-slate-600/30",
};

const PAGE_SIZE = 10;

export function AuditLog() {
  const [allRows, setAllRows]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [page, setPage]         = useState(1);

  // Filters
  const [entityType, setEntityType] = useState("");
  const [action, setAction]         = useState("");
  const [user, setUser]             = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await auditApi.list({
        entity_type: entityType || undefined,
      });
      setAllRows(res?.data || []);
    } catch (err) {
      showToast(err.message, "CRITICAL");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Client-side filter + paginate
  const filtered = allRows.filter((r) =>
    (!action     || (r.ACTION ?? "").includes(action)) &&
    (!user       || (r.PERFORMED_BY ?? "").toLowerCase().includes(user.toLowerCase()))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSearch = () => { setPage(1); load(); };
  const clear = () => { setEntityType(""); setAction(""); setUser(""); setPage(1); };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label">Entity Type</label>
            <select className="select w-44" value={entityType} onChange={(e) => setEntityType(e.target.value)}>
              {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t || "All Entities"}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Action</label>
            <select className="select w-56" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All Actions</option>
              {ACTIONS.filter(Boolean).map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Performed By</label>
            <input
              className="input w-40"
              placeholder="email or system"
              value={user}
              onChange={(e) => setUser(e.target.value)}
            />
          </div>
          <button onClick={handleSearch} className="btn-primary">
            <Search size={14} /> Search
          </button>
          <button onClick={clear} className="btn-ghost">
            <X size={14} /> Clear
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{filtered.length} audit entries</span>
        <span>Page {page} of {totalPages}</span>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-wrapper rounded-xl">
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Entity</th>
                <th>ID</th>
                <th>Performed By</th>
                <th>Delta</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>{Array.from({ length: 6 }).map((_, j) => (
                    <td key={j}><div className="h-3 bg-slate-800 rounded animate-pulse w-16" /></td>
                  ))}</tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-slate-500 py-12">
                    <ScrollText size={28} className="mx-auto mb-2 opacity-30" />
                    No audit records match your filters
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const rowId = row.AUDIT_ID ?? row.audit_id;
                  const isExpanded = expanded === rowId;
                  const colorClass = ACTION_COLOR[row.ACTION] || "bg-slate-700/40 text-slate-300 border-slate-600/30";
                  return (
                    <React.Fragment key={rowId}>
                      <tr
                        className="cursor-pointer"
                        onClick={() => setExpanded(isExpanded ? null : rowId)}
                      >
                        <td className="whitespace-nowrap text-xs">{timeAgo(row.PERFORMED_AT ?? row.performed_at)}</td>
                        <td>
                          <span className={`badge text-[10px] ${colorClass}`}>
                            {row.ACTION ?? row.action}
                          </span>
                        </td>
                        <td className="font-mono text-xs text-blue-400">{row.ENTITY_TYPE ?? row.entity_type}</td>
                        <td className="font-mono text-xs text-slate-400">{row.ENTITY_ID ?? row.entity_id ?? "—"}</td>
                        <td className="text-xs">{row.PERFORMED_BY ?? row.performed_by}</td>
                        <td className="text-xs text-blue-400 hover:text-blue-300">
                          {isExpanded ? "Hide" : "Show"}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-slate-900/60">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="grid grid-cols-2 gap-4 text-xs">
                              <div>
                                <p className="text-slate-500 mb-1 font-semibold">Previous Value</p>
                                <pre className="bg-slate-950 rounded-lg p-3 text-slate-400 text-[11px]">
                                  {row.OLD_VALUE ?? row.old_value ?? "—"}
                                </pre>
                              </div>
                              <div>
                                <p className="text-slate-500 mb-1 font-semibold">New Value</p>
                                <pre className="bg-slate-950 rounded-lg p-3 text-slate-400 text-[11px]">
                                  {row.NEW_VALUE ?? row.new_value ?? "—"}
                                </pre>
                              </div>
                            </div>
                            {(row.IP_ADDRESS ?? row.ip_address) && (
                              <p className="text-[10px] text-slate-600 mt-2">
                                Source IP: {row.IP_ADDRESS ?? row.ip_address}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="btn-ghost btn-sm"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="text-sm text-slate-400">
            Page {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="btn-ghost btn-sm"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
