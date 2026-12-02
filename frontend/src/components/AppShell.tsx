import { useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Footer from "./Footer";

interface AppShellProps {
  children: ReactNode;
}

const navigation = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/scan", label: "Threat scanner", icon: ScanSearch },
  { to: "/history", label: "Scan history", icon: History },
  { to: "/how-it-works", label: "How it works", icon: BookOpen },
  { to: "/safety", label: "Safety center", icon: ShieldAlert },
  { to: "/about", label: "About ScamShield", icon: ShieldCheck },
];

const pageTitles: Record<string, string> = {
  "/": "Welcome to ScamShield",
  "/dashboard": "Security dashboard",
  "/history": "Scan history",
  "/scan": "Scam analyzer",
  "/how-it-works": "How the analysis works",
  "/safety": "Digital safety center",
  "/about": "About ScamShield",
};

export default function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    token,
    loading,
    isDemoMode,
    isDemoSession,
    sessionRestoreError,
    logout,
  } = useAuth();
  const pageTitle = pageTitles[location.pathname] ?? "ScamShield workspace";

  const closeSidebar = () => setSidebarOpen(false);
  const handleLogout = () => {
    logout();
    closeSidebar();

    if (isDemoSession) {
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="workspace-shell">
      <aside
        id="workspace-sidebar"
        className={`workspace-sidebar ${sidebarOpen ? "is-open" : ""}`}
        aria-label="Workspace sidebar"
      >
        <Link to="/" className="workspace-brand" onClick={closeSidebar}>
          <span className="workspace-brand-mark">
            <ShieldCheck size={23} strokeWidth={2.2} />
          </span>
          <span className="workspace-brand-copy">
            <strong>ScamShield</strong>
            <small>SAFER DIGITAL DECISIONS</small>
          </span>
        </Link>

        <p className="sidebar-section-label">Workspace</p>
        <nav className="workspace-navigation" aria-label="Primary navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={closeSidebar}
                className={({ isActive }) =>
                  `workspace-nav-link ${isActive ? "is-active" : ""}`
                }
              >
                <Icon size={18} strokeWidth={1.9} />
                <span>{item.label}</span>
                {item.to === "/scan" && (
                  <span className="nav-link-indicator" aria-hidden="true" />
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-action-card">
          <div className="sidebar-action-icon">
            <ScanSearch size={18} />
          </div>
          <strong>Something suspicious?</strong>
          <p>Check a message, URL, or job offer in seconds.</p>
          <Link to="/scan" onClick={closeSidebar}>
            Start a scan
            <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="sidebar-account">
          {user ? (
            <>
              <span className="account-avatar" aria-hidden="true">
                {user.name.trim().charAt(0).toUpperCase()}
              </span>
              <span className="account-copy">
                <strong>{user.name}</strong>
                <small>{isDemoSession ? "Local account" : "Signed in"}</small>
              </span>
              <button
                className="account-action"
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : token ? (
            <div className="guest-account" role="status">
              <strong>
                {loading ? "Checking account…" : "Account sync unavailable"}
              </strong>
              {sessionRestoreError && <small>{sessionRestoreError}</small>}
            </div>
          ) : (
            <div className="guest-account">
              <strong>Protect your account</strong>
              <div>
                <Link to="/login" onClick={closeSidebar}>
                  Sign in
                </Link>
                <Link to="/register" onClick={closeSidebar}>
                  Create account
                </Link>
              </div>
            </div>
          )}
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="workspace-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={closeSidebar}
        />
      )}

      <div className="workspace-main">
        <header className="workspace-topbar">
          <button
            className="workspace-menu-button"
            type="button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-controls="workspace-sidebar"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="workspace-page-heading">
            <span>SCAMSHIELD / SECURITY WORKSPACE</span>
            <h1>{pageTitle}</h1>
          </div>

          <div className="workspace-topbar-actions">
            {!user && (!token || isDemoMode) && (
              <div className="topbar-guest-actions">
                <Link to="/login" className="topbar-auth-link">
                  Sign in
                </Link>
                <Link to="/register" className="topbar-register-link">
                  Create account
                </Link>
              </div>
            )}
            {token && (
              <span className="local-engine-status" role="status" aria-live="polite">
                <span />
                {loading
                  ? "Checking account…"
                  : sessionRestoreError
                    ? "Account sync unavailable"
                    : "Account sync ready"}
              </span>
            )}
            <Link to="/scan" className="topbar-scan-link">
              <ScanSearch size={17} />
              <span>New scan</span>
            </Link>
          </div>
        </header>

        <div className="workspace-content">{children}</div>
        <div className="workspace-footer">
          <Footer />
        </div>
      </div>
    </div>
  );
}
