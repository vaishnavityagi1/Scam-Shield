import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock3,
  FileSearch,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { scanAPI } from "../services/api";
import type { ScanSummary } from "../services/api";
import {
  readScanHistory,
  SCAN_HISTORY_UPDATED_EVENT,
} from "../services/scanHistory";
import type { ScanHistoryRecord } from "../services/scanHistory";
import { getRiskBandForLevel } from "../utils/risk";
import {
  formatScanDate,
  getScanHistoryLabel,
} from "../utils/scanHistoryPresentation";

export default function Dashboard() {
  const { token, user, loading: authLoading } = useAuth();
  const [history, setHistory] = useState<ScanHistoryRecord[]>([]);
  const [historySource, setHistorySource] = useState<"account" | "local" | null>(
    null
  );
  const [historyOwnerId, setHistoryOwnerId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [currentTime] = useState<number | null>(() => Date.now());
  const [remoteSummary, setRemoteSummary] = useState<ScanSummary | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const isLoading =
    authLoading || (Boolean(token) && loadedUserId !== (user?.id ?? null));
  const activeHistory = useMemo(
    () =>
      token
        ? historySource === "account" && historyOwnerId === user?.id
          ? history
          : []
        : historySource === "local"
          ? history
          : [],
    [history, historyOwnerId, historySource, token, user?.id]
  );
  const activeHistoryError =
    token
      ? historyOwnerId === user?.id
        ? historyError
        : ""
      : historySource === "local"
        ? historyError
        : "";

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    const controller = new AbortController();

    if (token) {
      Promise.all([
        scanAPI.getHistory(token, { page: 1, limit: 6 }, controller.signal),
        scanAPI.getSummary(token, controller.signal),
      ])
        .then(([historyResponse, summaryResponse]) => {
          if (!active) return;
          setHistory(historyResponse.records);
          setHistorySource("account");
          setHistoryOwnerId(user?.id ?? null);
          setRemoteSummary(summaryResponse.summary);
          setHistoryError("");
          setLoadedUserId(user?.id ?? null);
        })
        .catch((error: unknown) => {
          if (!active || controller.signal.aborted) return;
          setHistory([]);
          setHistorySource("account");
          setHistoryOwnerId(user?.id ?? null);
          setRemoteSummary(null);
          setHistoryError(
            error instanceof Error
              ? error.message
              : "Account scan data could not be loaded."
          );
          setLoadedUserId(user?.id ?? null);
        });

      return () => {
        active = false;
        controller.abort();
      };
    }

    const refreshHistory = () => {
      try {
        setHistory(readScanHistory());
        setHistorySource("local");
        setHistoryOwnerId(null);
        setHistoryError("");
      } catch {
        setHistory([]);
        setHistorySource("local");
        setHistoryOwnerId(null);
        setHistoryError(
          "Scan history could not be read from this browser. New scans will still work."
        );
      }
    };

    refreshHistory();
    window.addEventListener(SCAN_HISTORY_UPDATED_EVENT, refreshHistory);
    window.addEventListener("storage", refreshHistory);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener(SCAN_HISTORY_UPDATED_EVENT, refreshHistory);
      window.removeEventListener("storage", refreshHistory);
    };
  }, [authLoading, token, user?.id]);

  const localSummary = useMemo(() => {
    const highRisk = activeHistory.filter(
      (record) => getRiskBandForLevel(record.level).resultClass === "high"
    ).length;
    const lastSevenDays = activeHistory.filter(
      (record) => {
        const age = currentTime === null
          ? Number.POSITIVE_INFINITY
          : currentTime - Date.parse(record.createdAt);

        return age >= 0 && age <= 7 * 24 * 60 * 60 * 1000;
      }
    ).length;
    const averageScore =
      activeHistory.length > 0
        ? Math.round(
            activeHistory.reduce((total, record) => total + record.score, 0) /
              activeHistory.length
          )
        : null;

    return {
      totalScans: activeHistory.length,
      highRisk,
      lastSevenDays,
      averageScore,
    };
  }, [activeHistory, currentTime]);

  const accountSummary =
    historySource === "account" && historyOwnerId === user?.id
      ? remoteSummary
      : null;
  const summary = token ? accountSummary : localSummary;

  const riskDistribution = useMemo(() => {
    if (token) {
      return {
        low: accountSummary?.riskDistribution.low ?? 0,
        medium: accountSummary?.riskDistribution.medium ?? 0,
        high: accountSummary?.riskDistribution.high ?? 0,
        total: accountSummary?.totalScans ?? 0,
      };
    }

    const counts = {
      low: activeHistory.filter(
        (record) => getRiskBandForLevel(record.level).resultClass === "low"
      ).length,
      medium: activeHistory.filter(
        (record) => getRiskBandForLevel(record.level).resultClass === "medium"
      ).length,
      high: localSummary.highRisk,
    };

    return {
      low: counts.low,
      medium: counts.medium,
      high: counts.high,
      total: localSummary.totalScans,
    };
  }, [accountSummary, activeHistory, localSummary, token]);

  const activityDays = useMemo(() => {
    if (token) {
      const today = new Date();
      const utcToday = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
      );

      return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(utcToday);
        date.setUTCDate(utcToday.getUTCDate() - (6 - index));
        const key = date.toISOString().slice(0, 10);
        const count =
          accountSummary?.activityByDay.find((day) => day.date === key)?.count ??
          0;

        return {
          key,
          label:
            index === 6
              ? "Today"
              : new Intl.DateTimeFormat(undefined, {
                  weekday: "short",
                  timeZone: "UTC",
                }).format(date),
          count,
          isToday: index === 6,
        };
      });
    }

    if (currentTime === null) {
      return [];
    }

    const today = new Date(currentTime);
    today.setHours(0, 0, 0, 0);

    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - index));
      const count = activeHistory.filter((record) => {
        const scanDate = new Date(record.createdAt);

        return (
          scanDate.getFullYear() === date.getFullYear() &&
          scanDate.getMonth() === date.getMonth() &&
          scanDate.getDate() === date.getDate()
        );
      }).length;

      return {
        key: date.toISOString().slice(0, 10),
        label:
          index === 6
            ? "Today"
            : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
                date
              ),
        count,
        isToday: index === 6,
      };
    });
  }, [accountSummary, activeHistory, currentTime, token]);

  const maxDailyScans = Math.max(
    1,
    ...activityDays.map((day) => day.count)
  );
  const recentScans = token ? activeHistory : activeHistory.slice(0, 6);

  return (
    <main className="dashboard-page">
      {isLoading && (
        <div className="dashboard-notice" role="status">
          Loading your scan activity…
        </div>
      )}
      {activeHistoryError && (
        <div className="dashboard-notice" role="status">
          <AlertTriangle size={18} />
          {activeHistoryError}
        </div>
      )}

      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-kicker">
            <span />
            YOUR PERSONAL THREAT WORKSPACE
          </span>
          <h2>
            Make your next click
            <span> a safer one.</span>
          </h2>
          <p>
            Check suspicious messages, websites, and offers with a clear
            explanation of the warning signs.
          </p>
          <Link to="/scan" className="dashboard-primary-action">
            <FileSearch size={18} />
            Analyze something
            <ArrowRight size={17} />
          </Link>
          <div className="dashboard-hero-footnote">
            <ShieldCheck size={15} />
            {token
              ? "Submitted messages and PDF text are not retained. Safe scan metadata is saved to your account."
              : "Your scan history stays in this browser. Submitted content is not saved."}
          </div>
        </div>

        <div className="dashboard-hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-shield">
            <ShieldCheck size={64} strokeWidth={1.4} />
          </div>
          <span className="hero-signal hero-signal-one" />
          <span className="hero-signal hero-signal-two" />
          <span className="hero-signal hero-signal-three" />
          <div className="hero-visual-label">
            <span />
            Risk-aware browsing
          </div>
        </div>
      </section>

      <section className="dashboard-stats" aria-label="Scan statistics">
        <article className="dashboard-stat-card">
          <span className="stat-icon stat-icon-blue">
            <Activity size={19} />
          </span>
          <div>
            <span className="stat-label">Total scans</span>
            <strong>
              {summary?.totalScans ?? (isLoading ? "..." : "—")}
            </strong>
            <small>{token ? "Saved to your account" : "Saved on this device"}</small>
          </div>
        </article>

        <article className="dashboard-stat-card">
          <span className="stat-icon stat-icon-red">
            <ShieldAlert size={19} />
          </span>
          <div>
            <span className="stat-label">High / critical</span>
            <strong>{summary?.highRisk ?? (isLoading ? "..." : "—")}</strong>
            <small>Need careful review</small>
          </div>
        </article>

        <article className="dashboard-stat-card">
          <span className="stat-icon stat-icon-cyan">
            <Clock3 size={19} />
          </span>
          <div>
            <span className="stat-label">Last 7 days</span>
            <strong>
              {summary?.lastSevenDays ?? (isLoading ? "..." : "—")}
            </strong>
            <small>Recent checks</small>
          </div>
        </article>

        <article className="dashboard-stat-card">
          <span className="stat-icon stat-icon-violet">
            <FileSearch size={19} />
          </span>
          <div>
            <span className="stat-label">Average risk score</span>
            <strong>
              {summary?.averageScore === null ||
              summary?.averageScore === undefined
                ? isLoading
                  ? "..."
                  : "—"
                : summary.averageScore}
              {summary?.averageScore !== null &&
                summary?.averageScore !== undefined && (
                  <small className="stat-suffix">/100</small>
                )}
            </strong>
            <small>Across your saved scans</small>
          </div>
        </article>
      </section>

      <section className="dashboard-overview-grid">
        <article className="dashboard-panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-eyebrow">SEVEN-DAY PULSE</span>
              <h3>Scan activity</h3>
            </div>
            <span className="activity-local-badge">
              <span />
              {token ? "Account history" : "On this device"}
            </span>
          </div>

          <div className="activity-summary">
            <strong>
              {summary?.lastSevenDays ?? (isLoading ? "..." : "—")}
            </strong>
            <span>checks in the last 7 days</span>
          </div>

          <div
            className="activity-chart"
            role="list"
            aria-label="Scan activity for the last seven days"
          >
            {activityDays.map((day) => {
              const barHeight =
                day.count === 0
                  ? 4
                  : Math.max(14, (day.count / maxDailyScans) * 100);

              return (
                <div
                  className={`activity-day ${day.isToday ? "is-today" : ""}`}
                  key={day.key}
                  role="listitem"
                  aria-label={`${day.label}: ${day.count} scan${day.count === 1 ? "" : "s"}`}
                >
                  <span className="activity-day-count">{day.count}</span>
                  <div className="activity-bar-track">
                    <span
                      className="activity-bar"
                      style={{ height: `${barHeight}%` }}
                    />
                  </div>
                  <span className="activity-day-label">{day.label}</span>
                </div>
              );
            })}
          </div>

          <p className="activity-footnote">
            <ShieldCheck size={15} />
            {token
              ? "Activity is calculated from your saved scan metadata."
              : "Only scan summaries are used to draw this chart."}
          </p>
        </article>

        <article className="dashboard-panel risk-summary-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-eyebrow">RISK BREAKDOWN</span>
              <h3>What you’ve checked</h3>
            </div>
            <span className="risk-total">
              {token && !accountSummary ? "—" : riskDistribution.total} total
            </span>
          </div>

          <div className="risk-distribution">
            {(
              [
                ["Low", riskDistribution.low, "low"],
                ["Moderate", riskDistribution.medium, "medium"],
                ["High / critical", riskDistribution.high, "high"],
              ] as const
            ).map(([label, count, className]) => {
              const width =
                riskDistribution.total === 0
                  ? 0
                  : (count / riskDistribution.total) * 100;

              return (
                <div className="distribution-row" key={label}>
                  <div className="distribution-label">
                    <span className={`distribution-dot ${className}`} />
                    <span>{label}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="distribution-track">
                    <span
                      className={`distribution-fill ${className}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="privacy-card">
            <span className="privacy-card-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>Private by design</strong>
              <p>
                {token
                  ? "Scan type, score, signals, and recommendations are saved to your account. Submitted text and PDF contents are not retained."
                  : "Only scan type, score, and signal count are saved locally. Your message and PDF text are not retained."}
              </p>
            </div>
          </div>

          <Link to="/safety" className="safety-resource-link">
            Explore practical safety guidance
            <ArrowRight size={16} />
          </Link>
        </article>
      </section>

      <section className="dashboard-panel recent-scans-panel">
        <div className="panel-heading">
          <div>
            <span className="panel-eyebrow">YOUR ACTIVITY</span>
            <h3>Recent scans</h3>
          </div>
          <div className="panel-heading-actions">
            <Link to="/history" className="panel-link">
              View all <ArrowRight size={15} />
            </Link>
            <Link to="/scan" className="panel-link">
              New scan <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="dashboard-empty-state" role="status">
            Loading recent scans…
          </div>
        ) : activeHistoryError ? (
          <div className="dashboard-empty-state">
            <span className="empty-state-icon">
              <AlertTriangle size={25} />
            </span>
            <strong>Scan history is temporarily unavailable</strong>
            <p>Your scanner still works. Try again after checking your connection.</p>
          </div>
        ) : recentScans.length === 0 ? (
          <div className="dashboard-empty-state">
            <span className="empty-state-icon">
              <FileSearch size={25} />
            </span>
            <strong>Your scan activity will appear here</strong>
            <p>
              {token
                ? "Run your first check to save an explainable risk review to your account. Submitted text and PDF contents are not retained."
                : "Run a first check to get an explainable risk review. Submitted text and PDF content are not added to your saved scan history."}
            </p>
            <Link to="/scan">
              Open the scanner <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="recent-scan-list">
            {recentScans.map((record) => {
              const riskClass = getRiskBandForLevel(record.level).resultClass;

              return (
                <div className="recent-scan-row" key={record.id}>
                  <span className={`recent-scan-icon ${riskClass}`}>
                    {riskClass === "high" ? (
                      <ShieldAlert size={18} />
                    ) : riskClass === "medium" ? (
                      <AlertTriangle size={18} />
                    ) : (
                      <ShieldCheck size={18} />
                    )}
                  </span>
                  <span className="recent-scan-details">
                    <strong>
                      {getScanHistoryLabel(record)}
                    </strong>
                    <small>
                      {formatScanDate(record.createdAt)} · {record.signalCount}{" "}
                      signal{record.signalCount === 1 ? "" : "s"}
                    </small>
                  </span>
                  <span className={`recent-scan-risk ${riskClass}`}>
                    {record.level}
                  </span>
                  <strong className="recent-scan-score">
                    {record.score}
                    <small>/100</small>
                  </strong>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="dashboard-disclaimer">
        <AlertTriangle size={16} />
        ScamShield provides rule-based guidance. A low score does not guarantee
        that content is safe.
      </div>
    </main>
  );
}
