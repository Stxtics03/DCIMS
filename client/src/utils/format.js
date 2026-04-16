/**
 * DCIMS formatting utilities
 */

// ── Numbers ──────────────────────────────────────────────────
export function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

export function formatPct(value, decimals = 1) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatMbps(mbps) {
  if (mbps === null || mbps === undefined) return "—";
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(2)} Gbps`;
  return `${mbps.toFixed(1)} Mbps`;
}

export function formatEth(value) {
  return `${Number(value).toFixed(4)} ETH`;
}

// ── Dates ────────────────────────────────────────────────────
export function formatDate(ts, opts = {}) {
  if (!ts) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: opts.date ?? "medium",
    timeStyle: opts.time ?? undefined,
    timeZone:  opts.tz ?? "Asia/Kolkata",
  }).format(new Date(ts));
}

export function formatDateTime(ts) {
  return formatDate(ts, { date: "medium", time: "short" });
}

export function timeAgo(ts) {
  if (!ts) return "—";
  const seconds = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (seconds < 60)   return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function minutesToHuman(minutes) {
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
}

// ── Status / Severity helpers ─────────────────────────────────
export function getStatusClass(status) {
  const map = {
    ACTIVE:          "badge-active",
    MAINTENANCE:     "badge-maintenance",
    UNREACHABLE:     "badge-unreachable",
    PROVISIONING:    "badge-provisioning",
    DECOMMISSIONED:  "badge-decommissioned",
  };
  return map[status] || "badge";
}

export function getSeverityClass(severity) {
  return `badge-${severity?.toLowerCase()}` || "badge";
}

export function getComplianceColor(pct) {
  if (pct >= 99.5) return "bg-green-500";
  if (pct >= 97)   return "bg-amber-500";
  return "bg-red-500";
}

export function getMetricColor(pct) {
  if (pct >= 90) return "bg-red-500";
  if (pct >= 75) return "bg-amber-500";
  return "bg-blue-500";
}

// ── String helpers ───────────────────────────────────────────
export function truncateHash(hash, chars = 8) {
  if (!hash) return "—";
  return `${hash.slice(0, chars + 2)}...${hash.slice(-chars)}`;
}

export function getExplorerUrl(txHash, network = "polygon") {
  const bases = {
    polygon: "https://polygonscan.com/tx/",
    mumbai:  "https://mumbai.polygonscan.com/tx/",
    hardhat: "#", // local — no explorer
  };
  return `${bases[network] || bases.polygon}${txHash}`;
}
