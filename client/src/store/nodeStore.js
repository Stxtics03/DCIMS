import { create } from "zustand";
import { nodesApi } from "../lib/oracleApi";

export const useNodeStore = create((set, get) => ({
  nodes:   [],
  loading: false,
  error:   null,

  fetchNodes: async () => {
    set({ loading: true, error: null });
    try {
      const res = await nodesApi.list();
      set({ nodes: res.data, loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  updateNodeStatus: (nodeId, status) => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.NODE_ID === nodeId || n.node_id === nodeId
          ? { ...n, STATUS: status, status }
          : n
      ),
    }));
  },

  getNodeById: (id) => {
    const nodes = get().nodes;
    return nodes.find((n) => (n.NODE_ID || n.node_id) === id);
  },
}));
