import { useEffect, useState } from "react";
import {
  DndContext, DragOverlay, PointerSensor, useSensor, useSensors, closestCenter,
} from "@dnd-kit/core";
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { incidentsApi } from "../lib/oracleApi";
import { useIncidentStore } from "../store/incidentStore";
import { useAuthStore } from "../store/authStore";
import { showToast } from "../components/alerts/AlertToast";
import { getSeverityClass, getStatusClass, timeAgo } from "../utils/format";
import { Plus, GripVertical, Clock, User, X, AlertTriangle } from "lucide-react";

const COLUMNS = [
  { id: "OPEN",        label: "Open",        color: "border-red-500/30" },
  { id: "IN_PROGRESS", label: "In Progress", color: "border-amber-500/30" },
  { id: "RESOLVED",    label: "Resolved",    color: "border-green-500/30" },
];

export function Incidents() {
  const { incidents, loading, fetchIncidents, updateIncident, getByStatus } = useIncidentStore();
  const { isEngineer, profile } = useAuthStore();
  const [showCreate, setShowCreate] = useState(false);
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  useEffect(() => { fetchIncidents(); }, []);

  const handleDragEnd = async ({ active, over }) => {
    setActiveId(null);
    if (!over) return;

    const newStatus = over.id;
    const inc = incidents.find(
      (i) => String(i.INCIDENT_ID ?? i.incident_id) === String(active.id)
    );
    if (!inc || (inc.STATUS ?? inc.status) === newStatus) return;

    const incId = inc.INCIDENT_ID ?? inc.incident_id;
    // Optimistic update
    updateIncident(incId, { STATUS: newStatus, status: newStatus });

    try {
      await incidentsApi.update(incId, { status: newStatus });
      showToast(`Incident moved to ${newStatus.replace("_", " ")}`, "INFO");
    } catch (err) {
      // Revert
      updateIncident(incId, { STATUS: inc.STATUS, status: inc.status });
      showToast(err.message, "CRITICAL");
    }
  };

  const activeIncident = activeId
    ? incidents.find((i) => String(i.INCIDENT_ID ?? i.incident_id) === String(activeId))
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <p className="text-xs text-slate-500">{incidents.length} active incidents</p>
          {["P1","P2","P3","P4"].map((sev) => {
            const count = incidents.filter((i) => (i.SEVERITY ?? i.severity) === sev).length;
            if (!count) return null;
            return (
              <span key={sev} className={getSeverityClass(sev)}>{count} {sev}</span>
            );
          })}
        </div>
        {isEngineer() && (
          <button id="btn-raise-incident" onClick={() => setShowCreate(true)} className="btn-primary btn-sm">
            <Plus size={14} /> Raise Incident
          </button>
        )}
      </div>

      {/* Kanban board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {COLUMNS.map((col) => {
            const colIncidents = getByStatus(col.id);
            return (
              <KanbanColumn
                key={col.id}
                column={col}
                incidents={colIncidents}
              />
            );
          })}
        </div>

        <DragOverlay>
          {activeIncident && (
            <IncidentCard incident={activeIncident} isDragging />
          )}
        </DragOverlay>
      </DndContext>

      {/* Create Incident Modal */}
      {showCreate && (
        <CreateIncidentModal
          onClose={() => setShowCreate(false)}
          onSuccess={() => { setShowCreate(false); fetchIncidents(); }}
        />
      )}
    </div>
  );
}

function KanbanColumn({ column, incidents }) {
  return (
    <div className={`bg-slate-900/60 rounded-xl border ${column.color} p-3 min-h-96`}>
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-sm font-semibold text-slate-300">{column.label}</h3>
        <span className="text-xs bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full border border-slate-700">
          {incidents.length}
        </span>
      </div>
      <SortableContext
        items={incidents.map((i) => String(i.INCIDENT_ID ?? i.incident_id))}
        strategy={verticalListSortingStrategy}
        id={column.id}
      >
        <div className="space-y-2">
          {incidents.map((inc) => (
            <SortableIncident key={inc.INCIDENT_ID ?? inc.incident_id} incident={inc} />
          ))}
          {incidents.length === 0 && (
            <div className="text-center text-xs text-slate-600 py-8">Drop here</div>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function SortableIncident({ incident }) {
  const id = String(incident.INCIDENT_ID ?? incident.incident_id);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <IncidentCard incident={incident} dragListeners={listeners} />
    </div>
  );
}

function IncidentCard({ incident, dragListeners, isDragging }) {
  const severity  = incident.SEVERITY ?? incident.severity;
  const title     = incident.TITLE ?? incident.title;
  const hostname  = incident.NODE_HOSTNAME ?? incident.node_hostname;
  const raisedAt  = incident.RAISED_AT ?? incident.raised_at;
  const assignee  = incident.ASSIGNED_TO_NAME ?? incident.assigned_to_name;

  const borderColor = {
    P1: "border-l-red-500",
    P2: "border-l-amber-500",
    P3: "border-l-blue-500",
    P4: "border-l-slate-600",
  };

  return (
    <div className={`bg-surface-800 rounded-lg border border-slate-700 border-l-4 ${borderColor[severity] || "border-l-slate-600"} p-3 ${isDragging ? "shadow-xl rotate-1" : "hover:border-slate-600"} transition-all cursor-grab active:cursor-grabbing`}>
      <div className="flex items-start gap-2 mb-2">
        <div {...dragListeners} className="mt-0.5 text-slate-600 hover:text-slate-400 cursor-grab">
          <GripVertical size={12} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={getSeverityClass(severity)}>{severity}</span>
          </div>
          <p className="text-xs font-medium text-slate-200 break-words leading-snug">{title}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-[10px] text-slate-500 ml-4">
        {hostname && <span className="font-mono">{hostname}</span>}
        <span className="flex items-center gap-1"><Clock size={9} />{timeAgo(raisedAt)}</span>
        {assignee && <span className="flex items-center gap-1"><User size={9} />{assignee.split(" ")[0]}</span>}
      </div>
    </div>
  );
}

function CreateIncidentModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({ title: "", description: "", severity: "P3", node_id: "", rack_id: "" });
  const [submitting, setSubmitting] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await incidentsApi.create({
        ...form,
        node_id: form.node_id ? parseInt(form.node_id) : undefined,
        rack_id: form.rack_id ? parseInt(form.rack_id) : undefined,
      });
      showToast("Incident raised", form.severity === "P1" ? "CRITICAL" : "INFO");
      onSuccess();
    } catch (err) {
      showToast(err.message, "CRITICAL");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 glass z-50 flex items-center justify-center p-4">
      <div className="bg-surface-800 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-400" />
            Raise Incident
          </h2>
          <button onClick={onClose}><X size={18} className="text-slate-500 hover:text-slate-300" /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div>
            <label className="label">Severity</label>
            <div className="flex gap-2">
              {["P1","P2","P3","P4"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => set("severity", s)}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${
                    form.severity === s
                      ? s === "P1" ? "bg-red-600 border-red-500 text-white"
                        : s === "P2" ? "bg-amber-600 border-amber-500 text-white"
                        : s === "P3" ? "bg-blue-600 border-blue-500 text-white"
                        : "bg-slate-600 border-slate-500 text-white"
                      : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div><label className="label">Title *</label><input required className="input" value={form.title} onChange={e => set("title", e.target.value)} /></div>
          <div><label className="label">Description</label><textarea rows={3} className="input resize-none" value={form.description} onChange={e => set("description", e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Node ID (optional)</label><input type="number" className="input" value={form.node_id} onChange={e => set("node_id", e.target.value)} /></div>
            <div><label className="label">Rack ID (optional)</label><input type="number" className="input" value={form.rack_id} onChange={e => set("rack_id", e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" className={`btn ${form.severity === "P1" ? "btn-danger" : "btn-primary"}`} disabled={submitting}>
              {submitting ? "Raising..." : "Raise Incident"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
