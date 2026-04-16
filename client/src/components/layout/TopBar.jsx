import { useLocation } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { AlertBell } from "../alerts/AlertBell";
import { useAuthStore } from "../../store/authStore";
import { useMetaMask } from "../../hooks/useMetaMask";
import { truncateHash } from "../../utils/format";

const PAGE_TITLES = {
  "/":          { title: "Dashboard",        breadcrumb: ["Dashboard"] },
  "/nodes":     { title: "Node Inventory",   breadcrumb: ["Infrastructure", "Nodes"] },
  "/incidents": { title: "Incident Queue",   breadcrumb: ["Operations", "Incidents"] },
  "/slas":      { title: "SLA Console",      breadcrumb: ["Compliance", "SLAs"] },
  "/configs":   { title: "Config Snapshots", breadcrumb: ["Security", "Configs"] },
  "/reports":   { title: "Reports",          breadcrumb: ["Analytics", "Reports"] },
  "/audit":     { title: "Audit Log",        breadcrumb: ["Compliance", "Audit Log"] },
};

export function TopBar() {
  const location = useLocation();
  const { title, breadcrumb } = PAGE_TITLES[location.pathname] ||
    { title: "DCIMS", breadcrumb: ["DCIMS"] };

  const { logout } = useAuthStore();
  const { address, connected, connect } = useMetaMask();

  return (
    <header className="fixed top-0 left-60 right-0 h-16 bg-surface-900/80 glass border-b border-slate-800 z-20 flex items-center justify-between px-6">
      {/* Breadcrumb + Title */}
      <div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-0.5">
          {breadcrumb.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-1.5">
              {i > 0 && <ChevronRight size={10} />}
              <span>{crumb}</span>
            </span>
          ))}
        </div>
        <h1 className="text-base font-semibold text-slate-100">{title}</h1>
      </div>

      {/* Right side: wallet + alert bell */}
      <div className="flex items-center gap-3">
        {/* Wallet chip */}
        {connected && address ? (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-900/30 border border-green-700/40 text-xs text-green-300 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse-slow" />
            {truncateHash(address, 6)}
          </div>
        ) : (
          <button
            onClick={connect}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-600 transition-colors"
          >
            Connect Wallet
          </button>
        )}

        <AlertBell />

        {/* Logout */}
        <button
          onClick={logout}
          className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors flex items-center justify-center"
          title="Sign out"
        >
          ⏻
        </button>
      </div>
    </header>
  );
}
