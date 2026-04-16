import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Server, AlertTriangle, Shield, FileCode,
  BarChart3, ScrollText, ChevronRight, Wifi, WifiOff,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useMetaMask } from "../../hooks/useMetaMask";
import { truncateHash } from "../../utils/format";

const NAV_ITEMS = [
  { path: "/",          label: "Dashboard",       icon: LayoutDashboard },
  { path: "/nodes",     label: "Nodes",           icon: Server },
  { path: "/incidents", label: "Incidents",       icon: AlertTriangle },
  { path: "/slas",      label: "SLA Console",     icon: Shield },
  { path: "/configs",   label: "Config Snapshots",icon: FileCode },
  { path: "/reports",   label: "Reports",         icon: BarChart3 },
  { path: "/audit",     label: "Audit Log",       icon: ScrollText },
];

const ROLE_COLORS = {
  ADMIN:    "bg-blue-600/20 text-blue-300 border-blue-700/40",
  ENGINEER: "bg-indigo-600/20 text-indigo-300 border-indigo-700/40",
  AUDITOR:  "bg-slate-600/20 text-slate-300 border-slate-600/40",
};

export function Sidebar() {
  const { profile, user } = useAuthStore();
  const { address, connected, connect } = useMetaMask();
  const location = useLocation();

  return (
    <aside className="fixed top-0 left-0 h-screen w-60 bg-surface-900 border-r border-slate-800 flex flex-col z-30">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-glow-blue">
          <Server size={16} className="text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white tracking-tight">DCIMS</p>
          <p className="text-[10px] text-slate-500 leading-none">Infrastructure Mgmt</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5 scrollbar-thin">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            className={({ isActive }) =>
              `nav-link group ${isActive ? "active" : ""}`
            }
          >
            <Icon size={16} className="shrink-0" />
            <span>{label}</span>
            {location.pathname === path && (
              <ChevronRight size={14} className="ml-auto text-blue-400" />
            )}
          </NavLink>
        ))}
      </nav>

      {/* Wallet pill */}
      <div className="px-3 pb-3">
        {connected && address ? (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-900/20 border border-green-800/30">
            <Wifi size={12} className="text-green-400 shrink-0" />
            <span className="text-[11px] font-mono text-green-300 truncate">
              {truncateHash(address, 5)}
            </span>
          </div>
        ) : (
          <button
            onClick={connect}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
          >
            <WifiOff size={12} className="text-slate-500 shrink-0" />
            <span className="text-[11px] text-slate-400">Connect Wallet</span>
          </button>
        )}
      </div>

      {/* User footer */}
      {profile && (
        <div className="px-3 pb-4 border-t border-slate-800 pt-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {profile.full_name?.[0] ?? user?.email?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-200 truncate">
                {profile.full_name}
              </p>
              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border mt-0.5 ${ROLE_COLORS[profile.role]}`}>
                {profile.role}
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
