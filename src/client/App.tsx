import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./lib/api";
import { LoginScreen } from "./routes/Login";
import { DaysScreen } from "./routes/Days";
import { TravelScreen } from "./routes/Travel";
import { useEffect } from "react";

export function App() {
  const navigate = useNavigate();
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () => api.session(),
    retry: false,
  });

  useEffect(() => {
    const handler = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof ApiError && event.reason.status === 401) {
        navigate("/login", { replace: true });
      }
    };
    window.addEventListener("unhandledrejection", handler);
    return () => window.removeEventListener("unhandledrejection", handler);
  }, [navigate]);

  if (session.isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-stone-500">
        Loading…
      </div>
    );
  }

  const authed = session.data?.authenticated === true;

  return (
    <Routes>
      <Route
        path="/login"
        element={authed ? <Navigate to="/" replace /> : <LoginScreen />}
      />
      <Route
        path="/"
        element={
          authed ? <DaysScreen /> : <Navigate to="/login" replace />
        }
      />
      <Route
        path="/day/:date"
        element={
          authed ? <DaysScreen /> : <Navigate to="/login" replace />
        }
      />
      <Route
        path="/travel"
        element={
          authed ? <TravelScreen /> : <Navigate to="/login" replace />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
