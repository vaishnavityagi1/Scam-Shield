import {
  ArrowUpRight,
  Check,
  FileSearch,
  ShieldCheck,
} from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function AuthLayout() {
  const { token, loading, isDemoMode, sessionRestoreError } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-background-glow auth-background-glow-one" />
      <div className="auth-background-glow auth-background-glow-two" />

      <header className="auth-header">
        <Link to="/" className="auth-brand">
          <div className="auth-brand-icon">
            <ShieldCheck size={24} strokeWidth={2.2} />
          </div>

          <div>
            <div className="auth-brand-name">ScamShield</div>
            <div className="auth-brand-tagline">STAY ONE STEP AHEAD</div>
          </div>
        </Link>

        <Link to="/" className="auth-back-link">
          Back to website
        </Link>
      </header>

      <main className="auth-main">
        <section className="auth-promo-panel">
          <div className="auth-promo-kicker">
            <span />
            A clearer way to check
          </div>
          <h2>
            Pause the pressure.
            <span> See the signals.</span>
          </h2>
          <p>
            ScamShield turns suspicious messages, links and job offers into
            understandable warning signs and practical next steps.
          </p>

          <div className="auth-promo-benefits">
            <div>
              <span>
                <Check size={15} />
              </span>
              Explainable, rule-based reviews
            </div>
            <div>
              <span>
                <Check size={15} />
              </span>
              PDFs stay local; extracted text is not retained
            </div>
            <div>
              <span>
                <Check size={15} />
              </span>
              Scan summaries remain on this device
            </div>
          </div>

          <Link to="/how-it-works" className="auth-promo-link">
            How ScamShield works
            <ArrowUpRight size={16} />
          </Link>

          <div className="auth-promo-visual" aria-hidden="true">
            <div className="auth-promo-orbit" />
            <div className="auth-promo-shield">
              <ShieldCheck size={38} />
            </div>
            <div className="auth-promo-status">
              <FileSearch size={16} />
              <span>
                <strong>Know what to look for</strong>
                <small>Clear signals, safer decisions</small>
              </span>
            </div>
          </div>
        </section>

        <div className="auth-form-column">
          {!isDemoMode && token && loading && (
            <p className="auth-form-footnote" role="status">
              Checking your saved sign-in…
            </p>
          )}
          {!isDemoMode && sessionRestoreError && (
            <p className="auth-form-footnote" role="status">
              {sessionRestoreError}
            </p>
          )}
          <Outlet />
          <p className="auth-form-footnote">
            By continuing, you agree to use scan results as guidance, not a
            guarantee of safety.
          </p>
        </div>
      </main>
    </div>
  );
}