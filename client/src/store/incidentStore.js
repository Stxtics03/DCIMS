import { create } from "zustand";
import { incidentsApi } from "../lib/oracleApi";

export const useIncidentStore = create((set, get) => ({
  incidents: [],
  loading:   false,
  error:     null,

  fetchIncidents: async (params) => {
    set({ loading: true, error: null });
    try {
      // listAll fetches all statuses (open + in-progress + resolved) for Kanban view
      const res = await incidentsApi.listAll(params);
      set({ incidents: res.data, loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  updateIncident: (id, updates) => {
    set((state) => ({
      incidents: state.incidents.map((i) =>
        (i.INCIDENT_ID || i.incident_id) === id ? { ...i, ...updates } : i
      ),
    }));
  },

  removeIncident: (id) => {
    set((state) => ({
      incidents: state.incidents.filter(
        (i) => (i.INCIDENT_ID || i.incident_id) !== id
      ),
    }));
  },

  getByStatus: (status) =>
    get().incidents.filter(
      (i) => (i.STATUS || i.status) === status
    ),

  getCounts: () => {
    const all = get().incidents;
    return {
      P1: all.filter((i) => (i.SEVERITY || i.severity) === "P1").length,
      P2: all.filter((i) => (i.SEVERITY || i.severity) === "P2").length,
      P3: all.filter((i) => (i.SEVERITY || i.severity) === "P3").length,
      P4: all.filter((i) => (i.SEVERITY || i.severity) === "P4").length,
    };
  },
}));
