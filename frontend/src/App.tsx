
import { BrowserRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import { AuthProvider } from "./context/AuthContext";

import AuthLayout from "./layouts/AuthLayout";

import AppShell from "./components/AppShell";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import History from "./pages/History";
import HowItWorks from "./pages/HowItWorks";
import Safety from "./pages/Safety";
import About from "./pages/About";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Scan from "./pages/Scan";

function PublicLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}

function NotFound() {
  return (
    <div className="not-found-page">
      <h1>404</h1>
      <p>The page you're looking for doesn't exist.</p>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <PublicLayout>
                <Dashboard />
              </PublicLayout>
            }
          />

          <Route
            path="/history"
            element={
              <PublicLayout>
                <History />
              </PublicLayout>
            }
          />

          <Route
            path="/"
            element={
              <PublicLayout>
                <Home />
              </PublicLayout>
            }
          />

          <Route
            path="/how-it-works"
            element={
              <PublicLayout>
                <HowItWorks />
              </PublicLayout>
            }
          />

          <Route
            path="/safety"
            element={
              <PublicLayout>
                <Safety />
              </PublicLayout>
            }
          />

          <Route
            path="/about"
            element={
              <PublicLayout>
                <About />
              </PublicLayout>
            }
          />

          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          <Route
            path="/scan"
            element={
              <PublicLayout>
                <Scan />
              </PublicLayout>
            }
          />

          <Route
            path="*"
            element={
              <PublicLayout>
                <NotFound />
              </PublicLayout>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
