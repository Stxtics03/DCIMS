import { useState } from "react";
import { reportsApi } from "../lib/oracleApi";
import { showToast } from "../components/alerts/AlertToast";
import { formatPct, formatDate } from "../utils/format";
import { BarChart3, Download, RefreshCw, Filter } from "lucide-react";

const REPORT_TYPES = [
  { id: "capacity",  label: "Capacity Report" },
  { id: "uptime",    label: "Uptime Report" },
  { id: "incidents", label: "Incident Report" },
];

export function Reports() {
  const [reportType, setReportType] = useState("capacity");
  const [startDate, setStartDate]   = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split("T")[0];
  });
  const [endDate, setEndDate]   = useState(() => new Date().toISOString().split("T")[0]);
  const [dcId, setDcId]         = useState("");
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const params = { start_date: startDate, end_date: endDate, dc_id: dcId || undefined };
      let res;
      if (reportType === "capacity")  res = await reportsApi.capacity(params);
      if (reportType === "uptime")    res = await reportsApi.uptime(params);
      if (reportType === "incidents") res = await reportsApi.incidents(params);
      setData(res?.data || []);
    } catch (err) {
      showToast(err.message, "CRITICAL");
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = async () => {
    const params = { start_date: startDate, end_date: endDate, dc_id: dcId || undefined, format: "csv" };
    try {
      let res;
      if (reportType === "capacity")  res = await reportsApi.capacity(params);
      if (reportType === "uptime")    res = await reportsApi.uptime(params);
      if (reportType === "incidents") res = await reportsApi.incidents(params);
      // Response is CSV text
      const blob = new Blob([res], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dcims_${reportType}_${startDate}_${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err.message, "CRITICAL");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Controls */}
      <div className="card p-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="label">Report Type</label>
            <select id="report-type" className="select w-48" value={reportType} onChange={e => setReportType(e.target.value)}>
              {REPORT_TYPES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">From Date</label>
            <input type="date" className="input" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="label">To Date</label>
            <input type="date" className="input" value={endDate} onChange={e => setEndDate(e.target.value)} />
          </div>
          <div>
            <label className="label">DC ID (optional)</label>
            <input type="number" className="input w-24" placeholder="All" value={dcId} onChange={e => setDcId(e.target.value)} />
          </div>
          <button onClick={run} className="btn-primary" disabled={loading}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {loading ? "Running..." : "Run Report"}
          </button>
          {data?.length > 0 && (
            <button onClick={downloadCSV} className="btn-secondary">
              <Download size={14} /> Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {data === null ? (
        <div className="card p-16 text-center text-slate-500">
          <BarChart3 size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Configure your parameters and click Run Report</p>
        </div>
      ) : data.length === 0 ? (
        <div className="card p-12 text-center text-slate-500 text-sm">No data for this date range.</div>
      ) : (
        <div className="card">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-300">
              {REPORT_TYPES.find(r => r.id === reportType)?.label} · {startDate} → {endDate}
            </h3>
            <span className="text-xs text-slate-500">{data.length} rows</span>
          </div>
          <div className="table-wrapper rounded-none rounded-b-xl">
            <table className="data-table">
              <thead>
                <tr>
                  {Object.keys(data[0]).map((col) => (
                    <th key={col}>{col.replace(/_/g, " ").toLowerCase()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row, i) => (
                  <tr key={i}>
                    {Object.values(row).map((val, j) => (
                      <td key={j} className={typeof val === "number" ? "tabular-nums" : ""}>
                        {val !== null && val !== undefined ? String(val) : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
