import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "./store/authStore";
import { Layout } from "./components/layout/Layout";
import { AlertToast } from "./components/alerts/AlertToast";
import { Login }           from "./pages/Login";
import { Dashboard }       from "./pages/Dashboard";
import { Nodes }           from "./pages/Nodes";
import { NodeDetail }      from "./pages/NodeDetail";
import { Incidents }       from "./pages/Incidents";
import { SLAConsole }      from "./pages/SLAConsole";
import { ConfigSnapshots } from "./pages/ConfigSnapshots";
import { Reports }         from "./pages/Reports";
import { AuditLog }        from "./pages/AuditLog";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuthStore();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { initialize } = useAuthStore();

  useEffect(() => {
    initialize();
  }, []);

  return (
    <BrowserRouter>
      {/* Global toast container */}
      <AlertToast />

      <Routes>
        {/* Public */}
        <Route path="/login" element={<Login />} />

        {/* Protected — all inside Layout */}
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/"         element={<Dashboard />} />
                  <Route path="/nodes"    element={<Nodes />} />
                  <Route path="/nodes/:id" element={<NodeDetail />} />
                  <Route path="/incidents" element={<Incidents />} />
                  <Route path="/slas"     element={<SLAConsole />} />
                  <Route path="/configs"  element={<ConfigSnapshots />} />
                  <Route path="/reports"  element={<Reports />} />
                  <Route path="/audit"    element={<AuditLog />} />
                  {/* Fallback */}
                  <Route path="*"         element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
