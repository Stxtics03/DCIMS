import { create } from "zustand";
import { MOCK_ALERTS } from "../lib/mockData";

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";

export const useAlertStore = create((set, get) => ({
  alerts:      MOCK_MODE ? MOCK_ALERTS : [],
  unreadCount: MOCK_MODE ? MOCK_ALERTS.filter((a) => !a.ACK).length : 0,

  addAlert: (alert) => {
    set((state) => ({
      alerts: [alert, ...state.alerts].slice(0, 100), // keep last 100
      unreadCount: state.unreadCount + 1,
    }));
  },

  markAllRead: () => set({ unreadCount: 0 }),

  markRead: (id) => {
    set((state) => ({
      alerts: state.alerts.map((a) =>
        (a.id ?? a.ALERT_ID) === id ? { ...a, is_read: true, ACK: true } : a
      ),
      unreadCount: Math.max(0, state.unreadCount - (
        state.alerts.find((a) => (a.id ?? a.ALERT_ID) === id && !a.is_read && !a.ACK) ? 1 : 0
      )),
    }));
  },

  setAlerts: (alerts) => {
    const unread = alerts.filter((a) => !a.is_read && !a.ACK).length;
    set({ alerts, unreadCount: unread });
  },
}));
