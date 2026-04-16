import { useEffect, useState } from "react";
import { slasApi } from "../lib/oracleApi";
import { useAuthStore } from "../store/authStore";
import { showToast } from "../components/alerts/AlertToast";
import {
  formatPct, formatDate, getComplianceColor, truncateHash, getExplorerUrl,
} from "../utils/format";
import {
  Shield, Plus, ExternalLink, CheckCircle, XCircle, AlertTriangle, X,
} from "lucide-react";
import { useMetaMask } from "../hooks/useMetaMask";

export function SLAConsole() {
  const [slas, setSlas]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const { isAdmin } = useAuthStore();

  const load = () => {
    setLoading(true);
    slasApi.list()
      .then((res) => setSlas(res?.data || []))
      .catch((e) => showToast(e.message, "CRITICAL"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>{slas.length} SLAs total</span>
          <span>·</span>
          <span className="text-green-400">
            {slas.filter((s) => (s.SLA_STATUS ?? s.sla_status) === "ACTIVE").length} active
          </span>
        </div>
        {isAdmin() && (
          <button id="btn-create-sla" onClick={() => setShowModal(true)} className="btn-primary btn-sm">
            <Plus size={14} /> Create SLA
          </button>
        )}
      </div>

      {/* SLA table */}
      <div className="card">
        <div className="table-wrapper rounded-xl">
          <table className="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Node / Rack</th>
                <th>Target Uptime</th>
                <th>Compliance</th>
                <th>Breaches</th>
                <th>Status</th>
                <th>On-Chain Proof</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j}><div className="h-3 bg-slate-800 rounded animate-pulse w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : slas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-slate-500 py-12">
                    <Shield size={28} className="mx-auto mb-2 opacity-30" />
                    No SLAs registered yet.
                  </td>
                </tr>
              ) : (
                slas.map((sla) => {
                  const compliance = parseFloat(sla.COMPLIANCE_PCT ?? sla.compliance_pct ?? 100);
                  const status = sla.SLA_STATUS ?? sla.sla_status ?? "ACTIVE";
                  const breaches = sla.BREACH_COUNT ?? sla.breach_count ?? 0;
                  const txHash = sla.CONTRACT_TX_HASH ?? sla.contract_tx_hash;
                  const target = sla.UPTIME_TARGET_PCT ?? sla.uptime_target_pct;
                  const nodeName = sla.NODE_HOSTNAME ?? sla.node_hostname ?? sla.RACK_LABEL ?? sla.rack_label ?? "—";

                  return (
                    <tr key={sla.SLA_ID ?? sla.sla_id}>
                      <td className="font-medium text-slate-200">{sla.CLIENT_NAME ?? sla.client_name}</td>
                      <td className="font-mono text-xs">{nodeName}</td>
                      <td>{formatPct(target)}</td>
                      <td>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-semibold ${
                              compliance >= 99.5 ? "text-green-400" :
                              compliance >= 97   ? "text-amber-400" :
                              "text-red-400"
                            }`}>{formatPct(compliance)}</span>
                          </div>
                          <div className="compliance-bar w-28">
                            <div
                              className={`h-full rounded-full ${getComplianceColor(compliance)}`}
                              style={{ width: `${Math.min(compliance, 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`text-sm font-bold ${breaches > 0 ? "text-red-400" : "text-green-400"}`}>
                          {breaches}
                        </span>
                      </td>
                      <td>
                        {status === "ACTIVE"     ? <span className="badge-active">{status}</span>
                        : status === "EXPIRED"   ? <span className="badge bg-slate-700/60 text-slate-400 border-slate-600/50">{status}</span>
                        : <span className="badge bg-red-900/60 text-red-300 border-red-700/50">{status}</span>}
                      </td>
                      <td>
                        {txHash ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-slate-500">{truncateHash(txHash, 6)}</span>
                            <a
                              href={getExplorerUrl(txHash)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:text-blue-300"
                              title="View on explorer"
                            >
                              <ExternalLink size={13} />
                            </a>
                          </div>
                        ) : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <CreateSLAModal
          onClose={() => setShowModal(false)}
          onSuccess={() => { setShowModal(false); load(); }}
        />
      )}
    </div>
  );
}

function CreateSLAModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    client_name: "", node_id: "", rack_id: "",
    uptime_target_pct: "99.9", response_time_ms: "200",
    penalty_eth: "0.5", start_date: "", end_date: "",
  });
  const [step, setStep] = useState("form"); // "form" | "confirm" | "submitting"
  const { connect, connected } = useMetaMask();
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleConfirm = async () => {
    if (!connected) {
      try { await connect(); } catch { showToast("Please connect MetaMask first", "WARNING"); return; }
    }
    setStep("submitting");
    try {
      await slasApi.create({
        ...form,
        node_id: form.node_id ? parseInt(form.node_id) : undefined,
        rack_id: form.rack_id ? parseInt(form.rack_id) : undefined,
        uptime_target_pct: parseFloat(form.uptime_target_pct),
        response_time_ms: parseInt(form.response_time_ms),
        penalty_eth: parseFloat(form.penalty_eth),
      });
      showToast("SLA created and registered on-chain", "SUCCESS");
      onSuccess();
    } catch (err) {
      showToast(err.message, "CRITICAL");
      setStep("form");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 glass z-50 flex items-center justify-center p-4">
      <div className="bg-surface-800 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Shield size={16} className="text-blue-400" />
            Create SLA Contract
          </h2>
          <button onClick={onClose}><X size={18} className="text-slate-500" /></button>
        </div>

        {step === "form" ? (
          <div className="p-6 space-y-4">
            <div><label className="label">Client Name *</label><input required className="input" value={form.client_name} onChange={e => set("client_name", e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Node ID</label><input type="number" className="input" value={form.node_id} onChange={e => set("node_id", e.target.value)} /></div>
              <div><label className="label">Rack ID</label><input type="number" className="input" value={form.rack_id} onChange={e => set("rack_id", e.target.value)} /></div>
              <div><label className="label">Uptime Target %</label><input type="number" step="0.1" className="input" value={form.uptime_target_pct} onChange={e => set("uptime_target_pct", e.target.value)} /></div>
              <div><label className="label">Response Time (ms)</label><input type="number" className="input" value={form.response_time_ms} onChange={e => set("response_time_ms", e.target.value)} /></div>
              <div><label className="label">Penalty (ETH/breach)</label><input type="number" step="0.01" className="input" value={form.penalty_eth} onChange={e => set("penalty_eth", e.target.value)} /></div>
              <div><label className="label">Start Date</label><input type="date" className="input" value={form.start_date} onChange={e => set("start_date", e.target.value)} /></div>
              <div className="col-span-2"><label className="label">End Date</label><input type="date" className="input" value={form.end_date} onChange={e => set("end_date", e.target.value)} /></div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button onClick={() => setStep("confirm")} className="btn-primary" disabled={!form.client_name}>
                Review & Sign
              </button>
            </div>
          </div>
        ) : step === "confirm" ? (
          <div className="p-6 space-y-4">
            <div className="bg-blue-900/20 border border-blue-800/30 rounded-xl p-4 space-y-2 text-sm">
              <p className="font-semibold text-blue-300 mb-3">Review SLA Terms</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <span className="text-slate-500">Client</span><span className="text-slate-200">{form.client_name}</span>
                <span className="text-slate-500">Uptime Target</span><span className="text-slate-200">{form.uptime_target_pct}%</span>
                <span className="text-slate-500">Penalty/Breach</span><span className="text-slate-200">{form.penalty_eth} ETH</span>
                <span className="text-slate-500">Period</span><span className="text-slate-200">{form.start_date} → {form.end_date}</span>
              </div>
            </div>
            <div className="bg-amber-900/20 border border-amber-800/30 rounded-xl p-3 text-xs text-amber-300 flex gap-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>This will call <code>registerSLA()</code> on the Ethereum contract via MetaMask. Estimated gas: ~65,000.</span>
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setStep("form")} className="btn-secondary">Back</button>
              <button onClick={handleConfirm} className="btn-primary">
                Sign & Deploy On-Chain
              </button>
            </div>
          </div>
        ) : (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-full border-2 border-blue-500 border-t-transparent animate-spin mx-auto mb-4" />
            <p className="text-sm text-slate-300">Waiting for MetaMask confirmation...</p>
            <p className="text-xs text-slate-500 mt-1">Do not close this window</p>
          </div>
        )}
      </div>
    </div>
  );
}
