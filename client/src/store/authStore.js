import { create } from "zustand";
import { supabase } from "../lib/supabaseClient";

// ── Mock auth (set VITE_MOCK_AUTH=true in .env to bypass Supabase) ──
const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === "true";
const MOCK_USER = {
  id: "mock-admin-001",
  email: "admin@dcims.io",
  role: "authenticated",
};
const MOCK_PROFILE = {
  id: "mock-admin-001",
  full_name: "Admin User",
  role: "ADMIN",
  wallet_address: null,
};
const MOCK_CREDS = { email: "admin@dcims.io", password: "Admin1234!" };

export const useAuthStore = create((set, get) => ({
  user:    null,
  profile: null,
  session: null,
  loading: true,

  initialize: async () => {
    if (MOCK_MODE) {
      // Check sessionStorage for a persisted mock session
      const saved = sessionStorage.getItem("dcims_mock_session");
      if (saved) set({ user: MOCK_USER, profile: MOCK_PROFILE, loading: false });
      else        set({ loading: false });
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const profile = await get().fetchProfile(session.user.id);
      set({ user: session.user, session, profile, loading: false });
    } else {
      set({ loading: false });
    }

    // Listen for auth changes
    supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        const profile = await get().fetchProfile(session.user.id);
        set({ user: session.user, session, profile });
      } else if (event === "SIGNED_OUT") {
        set({ user: null, session: null, profile: null });
      }
    });
  },

  fetchProfile: async (userId) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    if (error) {
      console.error("fetchProfile error:", error);
      return null;
    }
    return data;
  },

  login: async (email, password) => {
    if (MOCK_MODE) {
      if (email === MOCK_CREDS.email && password === MOCK_CREDS.password) {
        sessionStorage.setItem("dcims_mock_session", "1");
        set({ user: MOCK_USER, profile: MOCK_PROFILE });
        return { user: MOCK_USER };
      }
      throw new Error("Invalid credentials (mock mode: use admin@dcims.io / Admin1234!)");
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  logout: async () => {
    if (MOCK_MODE) {
      sessionStorage.removeItem("dcims_mock_session");
      set({ user: null, session: null, profile: null });
      return;
    }
    await supabase.auth.signOut();
    set({ user: null, session: null, profile: null });
  },

  updateWallet: (walletAddress) => {
    set((state) => ({
      profile: state.profile ? { ...state.profile, wallet_address: walletAddress } : null,
    }));
  },

  // Role helpers
  isAdmin:    () => get().profile?.role === "ADMIN",
  isEngineer: () => ["ADMIN", "ENGINEER"].includes(get().profile?.role),
  isAuditor:  () => get().profile !== null,
}));
