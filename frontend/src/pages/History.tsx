
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  History as HistoryIcon,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { scanAPI } from "../services/api";
import type { ScanRecord, ScanSummary } from "../services/api";
import {
  removeScanHistoryRecord,
  readScanHistory,
  SCAN_HISTORY_UPDATED_EVENT,
} from "../services/scanHistory";
import type { ScanHistoryRecord, ScanType } from "../services/scanHistory";
import { getRiskBandForLevel } from "../utils/risk";
import DownloadScanReportButton from "../components/DownloadScanReportButton";
import {
  formatScanDate,
  getScanHistoryLabel,
  scanTypeLabels,
} from "../utils/scanHistoryPresentation";

type RiskFilter = "all" | "low" | "medium" | "high";
type TypeFilter = "all" | ScanType;

const riskFilters: { value: RiskFilter; label: string }[] = [
  { value: "all", label: "All risk levels" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Moderate" },
  { value: "high", label: "High / critical" },
];

function isRecordMatch(
  record: ScanHistoryRecord,
  search: string,
  typeFilter: TypeFilter,
  riskFilter: RiskFilter
) {
  const riskClass = getRiskBandForLevel(record.level).resultClass;
  const searchValue = search.trim().toLowerCase();

  const searchableMetadata = [
    getScanHistoryLabel(record),
    scanTypeLabels[record.type],
    record.level,
    String(record.score),
    formatScanDate(record.createdAt, true),
    record.fileName ?? "",
    ...(record.signals ?? []),
    record.explanation ?? "",
    ...(record.recommendations ?? []),
  ]
    .join(" ")
    .toLowerCase();

  return (
    (!searchValue || searchableMetadata.includes(searchValue)) &&
    (typeFilter === "all" || record.type === typeFilter) &&
    (riskFilter === "all" || riskClass === riskFilter)
  );
}

const PAGE_SIZE = 20;

export default function History() {
  const { token, user, isDemoMode, loading: authLoading } = useAuth();

  const [history, setHistory] = useState<ScanHistoryRecord[]>([]);
  const [historySource, setHistorySource] = useState<"account" | "local" | null>(
    null
  );
  const [historyOwnerId, setHistoryOwnerId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState<ScanSummary | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<ScanRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<ScanHistoryRecord | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionStatus, setActionStatus] = useState("");

  const detailController = useRef<AbortController | null>(null);

  const requestKey = [
    user?.id ?? (token ? "account" : "guest"),
    page,
    debouncedSearch,
    typeFilter,
    riskFilter,
    refreshKey,
  ].join("|");

  const isLoading =
    authLoading || (Boolean(token) && loadedRequestKey !== requestKey);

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

  const activeSummary =
    token && historySource === "account" && historyOwnerId === user?.id
      ? summary
      : null;

  const activeHistoryError = token
    ? historyOwnerId === user?.id
      ? historyError
      : ""
    : historySource === "local"
      ? historyError
      : "";

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (authLoading) return;

    let active = true;

    if (token) {
      const controller = new AbortController();

      const query = {
        page,
        limit: PAGE_SIZE,
        ...(debouncedSearch ? { q: debouncedSearch } : {}),
        ...(typeFilter !== "all" ? { type: typeFilter } : {}),
        ...(riskFilter !== "all" ? { risk: riskFilter } : {}),
      };

      Promise.all([
        scanAPI.getHistory(token, query, controller.signal),
        scanAPI.getSummary(token, controller.signal),
      ])
        .then(([historyResponse, summaryResponse]) => {
          if (!active) return;

          if (
            historyResponse.pagination.totalPages > 0 &&
            page > historyResponse.pagination.totalPages
          ) {
            setPage(historyResponse.pagination.totalPages);
            return;
          }

          setHistory(historyResponse.records);
          setHistorySource("account");
          setHistoryOwnerId(user?.id ?? null);
          setTotalRecords(historyResponse.pagination.total);
          setTotalPages(historyResponse.pagination.totalPages);
          setSummary(summaryResponse.summary);
          setHistoryError("");
          setLoadedRequestKey(requestKey);
        })
        .catch((error: unknown) => {
          if (!active || controller.signal.aborted) return;

          setHistory([]);
          setTotalRecords(0);
          setTotalPages(0);
          setSummary(null);

          setHistoryError(
            error instanceof Error
              ? error.message
              : "Account scan history could not be loaded."
          );

          setHistorySource("account");
          setHistoryOwnerId(user?.id ?? null);
          setLoadedRequestKey(requestKey);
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
        setTotalRecords(0);
        setTotalPages(0);

        setHistoryError(
          "Scan history could not be read from this browser. Check browser storage and try again."
        );
      }
    };

    refreshHistory();

    window.addEventListener(SCAN_HISTORY_UPDATED_EVENT, refreshHistory);
    window.addEventListener("storage", refreshHistory);

    return () => {
      active = false;
      window.removeEventListener(SCAN_HISTORY_UPDATED_EVENT, refreshHistory);
      window.removeEventListener("storage", refreshHistory);
    };
  }, [
    authLoading,
    debouncedSearch,
    page,
    refreshKey,
    requestKey,
    riskFilter,
    token,
    typeFilter,
    user?.id,
  ]);

  useEffect(
    () => () => {
      detailController.current?.abort();
    },
    []
  );

  const filteredHistory = useMemo(
    () =>
      token
        ? activeHistory
        : activeHistory.filter((record) =>
            isRecordMatch(record, search, typeFilter, riskFilter)
          ),
    [activeHistory, riskFilter, search, token, typeFilter]
  );

  const localTotalPages = Math.ceil(filteredHistory.length / PAGE_SIZE);

  const visibleHistory = token
    ? filteredHistory
    : filteredHistory.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const historyTotal = token
    ? activeSummary
      ? totalRecords
      : 0
    : activeHistory.length;

  const pageCount = token
    ? activeSummary
      ? totalPages
      : 0
    : localTotalPages;

  const activeFilters =
    search.trim().length > 0 || typeFilter !== "all" || riskFilter !== "all";

  const highRiskCount = token
    ? activeSummary?.highRisk ?? 0
    : activeHistory.filter(
        (record) => getRiskBandForLevel(record.level).resultClass === "high"
      ).length;

  const pdfCount = token
    ? activeSummary?.pdfScans ?? 0
    : activeHistory.filter((record) => record.isPdf).length;

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setTypeFilter("all");
    setRiskFilter("all");
    setPage(1);
  };

  const openDetails = async (record: ScanHistoryRecord) => {
    if (!token) {
      detailController.current?.abort();
      detailController.current = null;

      setIsDetailOpen(true);

      setSelectedRecord({
        ...record,
        signals: record.signals ?? [],
        explanation:
          record.explanation ??
          "Detailed analysis is unavailable for this older saved scan.",
        recommendations: record.recommendations ?? [],
      });

      setDetailError("");
      setDetailLoading(false);
      return;
    }

    detailController.current?.abort();

    const controller = new AbortController();
    detailController.current = controller;

    setIsDetailOpen(true);
    setSelectedRecord(null);
    setDetailError("");
    setDetailLoading(true);

    try {
      const response = await scanAPI.getScan(
        token,
        record.id,
        controller.signal
      );

      if (!controller.signal.aborted) {
        setSelectedRecord(response.scan);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setDetailError(
          error instanceof Error
            ? error.message
            : "Scan details could not be loaded."
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setDetailLoading(false);
      }
    }
  };

  const closeDetails = () => {
    detailController.current?.abort();
    detailController.current = null;

    setIsDetailOpen(false);
    setSelectedRecord(null);
    setDetailError("");
  };

  const deleteSelectedScan = async () => {
    if (!deleteTarget) return;

    setDeletingId(deleteTarget.id);
    setActionError("");
    setActionStatus("");

    try {
      if (token) {
        await scanAPI.deleteScan(token, deleteTarget.id);
      } else {
        const updatedHistory = removeScanHistoryRecord(deleteTarget.id);
        setHistory(updatedHistory);

        const matchingRecords = updatedHistory.filter((record) =>
          isRecordMatch(record, search, typeFilter, riskFilter)
        );

        const lastLocalPage = Math.max(
          1,
          Math.ceil(matchingRecords.length / PAGE_SIZE)
        );

        setPage((current) => Math.min(current, lastLocalPage));
      }

      setDeleteTarget(null);
      setActionStatus("Scan record deleted.");

      if (token) {
        setRefreshKey((current) => current + 1);
      }
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The scan could not be deleted."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="history-page">
      {authLoading || isLoading ? (
        <div className="history-notice" role="status">
          Loading your scan history…
        </div>
      ) : null}

      {activeHistoryError && !isLoading && (
        <div className="history-notice" role="alert">
          <AlertTriangle size={18} />
          {activeHistoryError}
        </div>
      )}

      {!token && !authLoading && !isDemoMode && (
        <div className="history-notice history-guest-notice">
          <ShieldCheck size={18} />
          Guest history is stored only in this browser.{" "}
          <Link to="/login">Sign in</Link> to sync your history to your account.
        </div>
      )}

      <section className="history-hero">
        <div className="history-hero-copy">
          <span className="history-kicker">
            <HistoryIcon size={15} />
            {token ? "ACCOUNT SCAN HISTORY" : "PRIVATE DEVICE LOG"}
          </span>

          <h2>
            Every check,
            <span> clearly accounted for.</span>
          </h2>

          <p>
            {token
              ? "Review saved risk assessments and recommendations. Original submitted content is stored only when you explicitly opt in for an individual scan."
              : "Review locally saved risk assessments, explanations, and safety recommendations. Original submitted content is never stored in guest history."}
          </p>
        </div>

        <Link to="/scan" className="history-primary-action">
          <Search size={17} />
          Start a new scan
          <ArrowRight size={16} />
        </Link>
      </section>

      <section className="history-summary" aria-label="History summary">
        <article className="history-summary-card">
          <span className="history-summary-icon blue">
            <HistoryIcon size={18} />
          </span>

          <span>
            <small>Saved reviews</small>
            <strong>
              {authLoading || isLoading
                ? "..."
                : token
                  ? activeSummary?.totalScans ?? "—"
                  : activeHistory.length}
            </strong>
          </span>
        </article>

        <article className="history-summary-card">
          <span className="history-summary-icon red">
            <ShieldAlert size={18} />
          </span>

          <span>
            <small>High / critical</small>
            <strong>
              {token && !activeSummary ? "—" : highRiskCount}
            </strong>
          </span>
        </article>

        <article className="history-summary-card">
          <span className="history-summary-icon cyan">
            <FileSearch size={18} />
          </span>

          <span>
            <small>PDF offer letters</small>
            <strong>{token && !activeSummary ? "—" : pdfCount}</strong>
          </span>
        </article>
      </section>

      <section className="history-records-panel">
        <div className="history-panel-heading">
          <div>
            <span className="panel-eyebrow">
              {token ? "SAVED TO YOUR ACCOUNT" : "ON THIS DEVICE"}
            </span>

            <h3>Scan records</h3>

            <p>
              {token
                ? "Search by scan type, risk, filename, or detected signal. Original submitted content is not included in search."
                : "Search by scan type, risk, score, filename, or detected signal. Original submitted content is not stored."}
            </p>
          </div>

          <span className="history-record-count">
            {token
              ? `${filteredHistory.length} shown / ${historyTotal} total`
              : `${filteredHistory.length} of ${activeHistory.length}`}
          </span>
        </div>

        <div className="history-filters">
          <label className="history-search">
            <Search size={17} />
            <span className="sr-only">Search scan metadata</span>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                token
                  ? "Search type, risk, filename, or signal"
                  : "Search type, risk, score, or date"
              }
            />

            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <X size={15} />
              </button>
            )}
          </label>

          <label className="history-select">
            <SlidersHorizontal size={16} />
            <span className="sr-only">Filter by scan type</span>

            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as TypeFilter);
                setPage(1);
              }}
            >
              <option value="all">All scan types</option>

              {Object.entries(scanTypeLabels).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="history-select">
            <span className="sr-only">Filter by risk level</span>

            <select
              value={riskFilter}
              onChange={(event) => {
                setRiskFilter(event.target.value as RiskFilter);
                setPage(1);
              }}
            >
              {riskFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>

          {activeFilters && (
            <button
              type="button"
              className="history-clear-filters"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

        {authLoading || isLoading ? (
          <div className="history-empty-state" role="status">
            <span className="history-empty-icon">
              <HistoryIcon size={24} />
            </span>

            <h4>Loading scan records</h4>
            <p>Your saved activity will appear here shortly.</p>
          </div>
        ) : activeHistoryError ? (
          <div className="history-empty-state">
            <span className="history-empty-icon">
              <AlertTriangle size={24} />
            </span>

            <h4>History is temporarily unavailable</h4>

            <p>
              {token
                ? "Your scanner still works. Check your connection or sign in again before retrying."
                : "Your scanner still works. Check browser storage settings before retrying."}
            </p>
          </div>
        ) : historyTotal === 0 ? (
          <div className="history-empty-state">
            <span className="history-empty-icon">
              <FileSearch size={24} />
            </span>

            <h4>Your scan history starts here</h4>

            <p>
              {token
                ? "Run a message, link, phone, marketplace, or job-offer check. The scan result and safe metadata will be saved to your account."
                : "Run a message, link, phone, marketplace, or job-offer check. A private summary will appear here."}
            </p>

            <Link to="/scan">
              Open the scanner <ArrowRight size={15} />
            </Link>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="history-empty-state">
            <span className="history-empty-icon">
              <Search size={24} />
            </span>

            <h4>No records match these filters</h4>
            <p>Try a different search or clear the selected filters.</p>

            <button type="button" onClick={clearFilters}>
              Reset search and filters
            </button>
          </div>
        ) : (
          <div className="history-record-list">
            <div
              className="history-list-header has-record-actions"
              aria-hidden="true"
            >
              <span />
              <span>SCAN TYPE</span>
              <span>DATE & SIGNALS</span>
              <span>RISK</span>
              <span>SCORE</span>
              <span>ACTIONS</span>
            </div>

            {visibleHistory.map((record) => {
              const riskClass = getRiskBandForLevel(record.level).resultClass;

              return (
                <article
                  className="history-record-row has-record-actions"
                  key={record.id}
                  onClick={() => void openDetails(record)}
                >
                  <span className={`history-record-icon ${riskClass}`}>
                    {riskClass === "high" ? (
                      <ShieldAlert size={19} />
                    ) : riskClass === "medium" ? (
                      <AlertTriangle size={19} />
                    ) : (
                      <ShieldCheck size={19} />
                    )}
                  </span>

                  <span className="history-record-type">
                    <strong>{getScanHistoryLabel(record)}</strong>

                    <small>
                      {record.isPdf
                        ? record.fileName ?? "PDF offer letter"
                        : scanTypeLabels[record.type]}
                    </small>
                  </span>

                  <span className="history-record-date">
                    <strong>{formatScanDate(record.createdAt, true)}</strong>

                    <small>
                      {record.signalCount} signal
                      {record.signalCount === 1 ? "" : "s"} detected
                    </small>
                  </span>

                  <span className={`history-record-risk ${riskClass}`}>
                    {record.level}
                  </span>

                  <strong className="history-record-score">
                    {record.score}
                    <small>/100</small>
                  </strong>

                  <div className="history-record-actions">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void openDetails(record);
                      }}
                    >
                      View details
                    </button>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        setActionError("");
                        setActionStatus("");
                        setDeleteTarget(record);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {actionError && (
          <p className="history-action-message error" role="alert">
            {actionError}
          </p>
        )}

        {actionStatus && (
          <p className="history-action-message" role="status">
            {actionStatus}
          </p>
        )}

        {pageCount > 1 && (
          <nav className="history-pagination" aria-label="Scan history pages">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || isLoading}
            >
              Previous
            </button>

            <span>
              Page {page} of {pageCount}
            </span>

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(pageCount, current + 1))
              }
              disabled={page >= pageCount || isLoading}
            >
              Next
            </button>
          </nav>
        )}
      </section>

      <p className="history-privacy-note">
        <ShieldCheck size={16} />

        {token
          ? "Original submitted content is stored only when you explicitly opt in for an individual scan. Delete the scan record to remove its saved content."
          : isDemoMode
            ? "History stays in this browser. Original submitted content is never saved."
            : "Guest history is stored in this browser only. Original submitted content is never saved."}
      </p>

      {isDetailOpen && (
        <div
          className="scan-record-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails();
          }}
        >
          <section
            className="scan-record-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="scan-record-title"
          >
            <header>
              <div>
                <span className="panel-eyebrow">SAVED ANALYSIS</span>
                <h3 id="scan-record-title">Scan details</h3>
              </div>

              <button
                type="button"
                className="scan-record-modal-close"
                onClick={closeDetails}
                aria-label="Close scan details"
              >
                <X size={18} />
              </button>
            </header>

            {detailLoading ? (
              <p className="scan-record-modal-state" role="status">
                Loading saved analysis…
              </p>
            ) : detailError ? (
              <p className="scan-record-modal-state error" role="alert">
                {detailError}
              </p>
            ) : selectedRecord ? (
              <>
                <div className="scan-record-detail-summary">
                  <span>{getScanHistoryLabel(selectedRecord)}</span>

                  <strong
                    className={
                      getRiskBandForLevel(selectedRecord.level).resultClass
                    }
                  >
                    {selectedRecord.level} · {selectedRecord.score}/100
                  </strong>

                  <small>
                    {formatScanDate(selectedRecord.createdAt, true)}
                  </small>
                </div>

                {selectedRecord.fileName && (
                  <p className="scan-record-file-name">
                    PDF offer letter: {selectedRecord.fileName}
                  </p>
                )}

                <div className="scan-record-detail-section">
                  <h4>What this means</h4>
                  <p>{selectedRecord.explanation}</p>
                </div>

                <div className="scan-record-detail-section">
                  <h4>Detected signals</h4>

                  {selectedRecord.signals.length > 0 ? (
                    <ul>
                      {selectedRecord.signals.map((signal) => (
                        <li key={signal}>{signal}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No signal details were saved for this scan.</p>
                  )}
                </div>

                <div className="scan-record-detail-section">
                  <h4>Recommendations</h4>

                  {selectedRecord.recommendations.length > 0 ? (
                    <ul>
                      {selectedRecord.recommendations.map((recommendation) => (
                        <li key={recommendation}>{recommendation}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>No recommendations were saved for this scan.</p>
                  )}
                </div>

                {selectedRecord.originalContent ? (
                  <div className="scan-record-detail-section">
                    <h4>Original submitted content</h4>

                    <pre className="scan-record-original-content">
                      {selectedRecord.originalContent}
                    </pre>

                    <p className="scan-record-detail-privacy">
                      This content was saved because you explicitly opted in
                      during this scan. You can remove it by deleting this scan
                      record.
                    </p>
                  </div>
                ) : (
                  <p className="scan-record-detail-privacy">
                    Original content wasn't saved for this scan. You may not
                    have opted in, or this may be an older scan or a guest
                    record.
                  </p>
                )}

                {selectedRecord.signals.length > 0 &&
                  selectedRecord.recommendations.length > 0 && (
                    <DownloadScanReportButton
                      report={{
                        type: selectedRecord.type,
                        score: selectedRecord.score,
                        level: selectedRecord.level,
                        signals: selectedRecord.signals,
                        explanation: selectedRecord.explanation,
                        recommendations: selectedRecord.recommendations,
                        createdAt: selectedRecord.createdAt,
                        ...(selectedRecord.fileName
                          ? { fileName: selectedRecord.fileName }
                          : {}),
                      }}
                    />
                  )}
              </>
            ) : null}
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="scan-record-modal-backdrop">
          <section
            className="scan-record-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-scan-title"
            aria-describedby="delete-scan-description"
          >
            <span className="history-empty-icon">
              <AlertTriangle size={23} />
            </span>

            <h3 id="delete-scan-title">Delete this scan record?</h3>

            <p id="delete-scan-description">
              This removes the saved analysis{" "}
              {token ? "from your account" : "from this browser"} and cannot be
              undone.
            </p>

            {actionError && (
              <p className="scan-record-modal-state error" role="alert">
                {actionError}
              </p>
            )}

            <div className="scan-record-confirm-actions">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deletingId !== null}
              >
                Cancel
              </button>

              <button
                type="button"
                className="danger"
                onClick={() => void deleteSelectedScan()}
                disabled={deletingId === deleteTarget.id}
              >
                {deletingId === deleteTarget.id
                  ? "Deleting…"
                  : "Delete record"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
