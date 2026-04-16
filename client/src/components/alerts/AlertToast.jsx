import { useState, useEffect } from "react";
import { X, AlertTriangle, Info, CheckCircle } from "lucide-react";

const ICONS = {
  CRITICAL: <AlertTriangle size={16} className="text-red-400" />,
  WARNING:  <AlertTriangle size={16} className="text-amber-400" />,
  INFO:     <Info          size={16} className="text-blue-400" />,
  SUCCESS:  <CheckCircle   size={16} className="text-green-400" />,
};

const CLASSES = {
  CRITICAL: "toast-critical",
  WARNING:  "toast-warning",
  INFO:     "toast-info",
  SUCCESS:  "toast-info",
};

let toastQueue = [];
let setToastsGlobal = null;

export function showToast(message, severity = "INFO", duration = 5000) {
  const id = Date.now() + Math.random();
  const toast = { id, message, severity };
  toastQueue = [toast, ...toastQueue].slice(0, 5);
  if (setToastsGlobal) setToastsGlobal([...toastQueue]);
  if (duration > 0) {
    setTimeout(() => dismissToast(id), duration);
  }
  return id;
}

export function dismissToast(id) {
  toastQueue = toastQueue.filter((t) => t.id !== id);
  if (setToastsGlobal) setToastsGlobal([...toastQueue]);
}

export function AlertToast() {
  const [toasts, setToasts] = useState([]);
  setToastsGlobal = setToasts;

  useEffect(() => () => { setToastsGlobal = null; }, []);

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div key={toast.id} className={`${CLASSES[toast.severity] || CLASSES.INFO} pointer-events-auto`}>
          {ICONS[toast.severity]}
          <p className="text-sm flex-1">{toast.message}</p>
          <button
            onClick={() => dismissToast(toast.id)}
            className="shrink-0 opacity-60 hover:opacity-100"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
