import { useState, useRef, useEffect } from "react";
import { Bell, X, AlertTriangle, Cpu, HardDrive, Wifi } from "lucide-react";
import { useAlertStore } from "../../store/alertStore";
import { useSupabaseRealtime } from "../../hooks/useSupabaseRealtime";
import { supabase } from "../../lib/supabaseClient";
import { timeAgo } from "../../utils/format";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";


const ALERT_ICONS = {
  CPU_HIGH:     <Cpu size={14} className="text-amber-400" />,
  RAM_HIGH:     <HardDrive size={14} className="text-amber-400" />,
  STORAGE_HIGH: <HardDrive size={14} className="text-amber-400" />,
  SLA_BREACH:   <AlertTriangle size={14} className="text-red-400" />,
  NODE_DOWN:    <Wifi size={14} className="text-red-400" />,
  INCIDENT_P1:  <AlertTriangle size={14} className="text-red-400" />,
};

export function AlertBell() {
  const { alerts, unreadCount, addAlert, markAllRead, setAlerts } = useAlertStore();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Load initial unread alerts (skip in mock mode — already seeded)
  useEffect(() => {
    if (MOCK_MODE) return;
    supabase
      .from("alerts")
      .select("*")
      .eq("is_read", false)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setAlerts(data);
      });
  }, []);

  // Subscribe to new alerts in realtime
  useSupabaseRealtime({
    table: "alerts",
    onInsert: (payload) => addAlert(payload.new),
  });

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMarkRead = async () => {
    markAllRead();
    if (!MOCK_MODE) {
      await supabase.from("alerts").update({ is_read: true }).eq("is_read", false);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        id="alert-bell-btn"
        onClick={() => setOpen((o) => !o)}
        className="relative w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-slate-200 flex items-center justify-center transition-colors"
        aria-label="Notifications"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1 animate-pulse-slow">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-80 bg-surface-800 border border-slate-700 rounded-xl shadow-xl z-50 animate-slide-up">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
            <p className="text-sm font-semibold text-slate-200">Alerts</p>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkRead}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Mark all read
                </button>
              )}
              <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-300">
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Alert list */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800 scrollbar-thin">
            {alerts.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-500">
                No unread alerts
              </div>
            ) : (
              alerts.slice(0, 20).map((alert) => {
                const id       = alert.id      ?? alert.ALERT_ID;
                const msg      = alert.message  ?? alert.MESSAGE;
                const ts       = alert.created_at ?? alert.CREATED_AT;
                const unread   = !alert.is_read && !alert.ACK;
                const severity = alert.severity  ?? alert.SEVERITY ?? "INFO";
                const dotColor = severity === "CRITICAL" ? "bg-red-400" : severity === "WARNING" ? "bg-amber-400" : "bg-blue-400";
                return (
                  <div
                    key={id}
                    className={`px-4 py-3 flex items-start gap-3 hover:bg-slate-800/50 transition-colors ${
                      unread ? "bg-blue-900/10" : ""
                    }`}
                  >
                    <div className="mt-0.5">
                      {ALERT_ICONS[alert.alert_type] || <Bell size={14} className="text-slate-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-200 leading-snug">{msg}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{timeAgo(ts)}</p>
                    </div>
                    {unread && (
                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor} shrink-0 mt-1.5`} />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
