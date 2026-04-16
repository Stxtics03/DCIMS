import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { showToast } from "../components/alerts/AlertToast";
import { Server, Shield, Eye, EyeOff } from "lucide-react";

export function Login() {
  const { login, user } = useAuthStore();
  const navigate = useNavigate();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);

  // If already logged in, go straight to dashboard
  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      showToast(err.message || "Invalid email or password", "CRITICAL");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      {/* Background gradient */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/3 w-64 h-64 bg-indigo-600/8 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center mx-auto mb-4 shadow-glow-blue">
            <Server size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">DCIMS</h1>
          <p className="text-sm text-slate-400 mt-1">Data Center Infrastructure Management</p>
        </div>

        {/* Card */}
        <div className="card p-8">
          <h2 className="text-base font-semibold text-slate-200 mb-6">Sign in to your account</h2>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="label">Email address</label>
              <input
                id="login-email"
                type="email"
                required
                autoFocus
                className="input"
                placeholder="admin@dcims.io"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="login-password" className="label">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? "text" : "password"}
                  required
                  className="input pr-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              id="btn-login"
              type="submit"
              className="btn-primary w-full py-2.5 text-sm font-semibold mt-2"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  Signing in...
                </span>
              ) : (
                "Sign in"
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800">
            <div className="flex items-start gap-3 text-xs text-slate-500">
              <Shield size={13} className="text-blue-400 shrink-0 mt-0.5" />
              <p>
                This system uses Supabase Auth (JWT) + Oracle RBAC.
                After login, connect your MetaMask wallet for on-chain SLA operations.
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-600 mt-6">
          DCIMS v1.0 · Oracle SQL + Supabase + Ethereum
        </p>
      </div>
    </div>
  );
}
