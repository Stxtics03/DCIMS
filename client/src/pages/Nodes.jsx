import { useEffect, useState } from "react";
import { useNodeStore } from "../store/nodeStore";
import { nodesApi } from "../lib/oracleApi";
import { NodeCard } from "../components/nodes/NodeCard";
import { useAuthStore } from "../store/authStore";
import { showToast } from "../components/alerts/AlertToast";
import {
  Plus, Search, Filter, Server, RefreshCw, X,
} from "lucide-react";

const STATUS_FILTERS = ["All", "ACTIVE", "MAINTENANCE", "PROVISIONING", "DECOMMISSIONED"];
const TYPE_FILTERS   = ["All", "COMPUTE", "STORAGE", "NETWORK", "HYPERVISOR"];

export function Nodes() {
  const { nodes, loading, fetchNodes } = useNodeStore();
  const { isAdmin } = useAuthStore();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter,   setTypeFilter]   = useState("All");
  const [showModal, setShowModal] = useState(false);

  useEffect(() => { fetchNodes(); }, []);

  const filtered = nodes.filter((n) => {
    const hostname = n.HOSTNAME ?? n.hostname ?? "";
    const status   = n.STATUS   ?? n.status ?? "";
    const type     = n.NODE_TYPE ?? n.node_type ?? "";
    const ip       = n.IP_ADDRESS ?? n.ip_address ?? "";

    return (
      (statusFilter === "All" || status === statusFilter) &&
      (typeFilter   === "All" || type   === typeFilter) &&
      (hostname.toLowerCase().includes(search.toLowerCase()) ||
       ip.includes(search))
    );
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            id="node-search"
            className="input pl-9"
            placeholder="Search hostname or IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
              <X size={13} />
            </button>
          )}
        </div>

        <select
          id="node-status-filter"
          className="select w-auto"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {STATUS_FILTERS.map((s) => <option key={s}>{s}</option>)}
        </select>

        <select
          id="node-type-filter"
          className="select w-auto"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          {TYPE_FILTERS.map((t) => <option key={t}>{t}</option>)}
        </select>

        <button onClick={fetchNodes} className="btn-ghost btn-sm">
          <RefreshCw size={13} />
        </button>

        {isAdmin() && (
          <button
            id="btn-register-node"
            onClick={() => setShowModal(true)}
            className="btn-primary btn-sm"
          >
            <Plus size={14} />
            Register Node
          </button>
        )}
      </div>

      {/* Results count */}
      <p className="text-xs text-slate-500">
        {loading ? "Loading..." : `${filtered.length} of ${nodes.length} nodes`}
      </p>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card p-4 h-52 animate-pulse">
              <div className="h-4 bg-slate-700 rounded w-2/3 mb-3" />
              <div className="space-y-2">
                {[1,2,3,4].map(j => <div key={j} className="h-2 bg-slate-800 rounded" />)}
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-16 text-center text-slate-500">
          <Server size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No nodes match your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((node) => (
            <NodeCard key={node.NODE_ID ?? node.node_id} node={node} />
          ))}
        </div>
      )}

      {/* Register Node Modal */}
      {showModal && (
        <RegisterNodeModal
          onClose={() => setShowModal(false)}
          onSuccess={() => { setShowModal(false); fetchNodes(); }}
        />
      )}
    </div>
  );
}

function RegisterNodeModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    rack_id: "", hostname: "", ip_address: "", node_type: "COMPUTE",
    cpu_cores: "", ram_gb: "", storage_tb: "", os: "",
    rack_unit_start: "", rack_unit_end: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await nodesApi.create({
        ...form,
        rack_id: parseInt(form.rack_id),
        cpu_cores: parseInt(form.cpu_cores),
        ram_gb: parseInt(form.ram_gb),
        storage_tb: parseFloat(form.storage_tb),
        rack_unit_start: parseInt(form.rack_unit_start),
        rack_unit_end: parseInt(form.rack_unit_end),
      });
      showToast("Node registered successfully", "SUCCESS");
      onSuccess();
    } catch (err) {
      showToast(err.message, "CRITICAL");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 glass z-50 flex items-center justify-center p-4">
      <div className="bg-surface-800 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-base font-semibold text-white">Register New Node</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300"><X size={18} /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Rack ID</label><input className="input" required value={form.rack_id} onChange={e => set("rack_id", e.target.value)} /></div>
            <div><label className="label">Node Type</label>
              <select className="select" value={form.node_type} onChange={e => set("node_type", e.target.value)}>
                {["COMPUTE","STORAGE","NETWORK","HYPERVISOR"].map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="col-span-2"><label className="label">Hostname</label><input className="input font-mono" required placeholder="srv-prod-001" value={form.hostname} onChange={e => set("hostname", e.target.value)} /></div>
            <div className="col-span-2"><label className="label">IP Address</label><input className="input font-mono" required placeholder="10.0.1.100" value={form.ip_address} onChange={e => set("ip_address", e.target.value)} /></div>
            <div><label className="label">CPU Cores</label><input type="number" className="input" required value={form.cpu_cores} onChange={e => set("cpu_cores", e.target.value)} /></div>
            <div><label className="label">RAM (GB)</label><input type="number" className="input" required value={form.ram_gb} onChange={e => set("ram_gb", e.target.value)} /></div>
            <div><label className="label">Storage (TB)</label><input type="number" step="0.01" className="input" required value={form.storage_tb} onChange={e => set("storage_tb", e.target.value)} /></div>
            <div><label className="label">OS</label><input className="input" placeholder="Ubuntu 22.04" value={form.os} onChange={e => set("os", e.target.value)} /></div>
            <div><label className="label">Rack Unit Start</label><input type="number" className="input" required value={form.rack_unit_start} onChange={e => set("rack_unit_start", e.target.value)} /></div>
            <div><label className="label">Rack Unit End</label><input type="number" className="input" required value={form.rack_unit_end} onChange={e => set("rack_unit_end", e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? "Registering..." : "Register Node"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
