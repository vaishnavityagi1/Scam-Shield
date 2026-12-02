
import { useEffect, useReducer, useRef, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  FileText,
  Gift,
  Hash,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Timer,
  Wallet,
} from "lucide-react";
import { getRiskBandForLevel } from "../utils/risk";
import PdfOfferLetterUpload from "../components/PdfOfferLetterUpload";
import type { ScanType } from "../services/scanHistory";
import { MAX_SCAN_TEXT_LENGTH } from "../services/api";
import { submitScan } from "../services/scanSubmission";
import { useAuth } from "../context/useAuth";
import { Link } from "react-router-dom";
import DownloadScanReportButton from "../components/DownloadScanReportButton";
import type { ScanReportData } from "../services/scanReport";
import {
  initialScanInputState,
  isScanInputBlocked,
  scanInputReducer,
} from "../utils/scanInputState";
import type { ScanResult } from "../services/scanAnalysis";

type ScanOption = {
  id: ScanType;
  title: string;
  description: string;
  icon: typeof MessageSquare;
};

const scanOptions: ScanOption[] = [
  {
    id: "message",
    title: "Message",
    description: "WhatsApp, SMS or chat",
    icon: MessageSquare,
  },
  {
    id: "url",
    title: "URL",
    description: "Check a suspicious link",
    icon: Link2,
  },
  {
    id: "email",
    title: "Email",
    description: "Analyze an email",
    icon: Mail,
  },
  {
    id: "phone",
    title: "Phone",
    description: "Check a phone number",
    icon: Phone,
  },
  {
    id: "job",
    title: "Job Offer",
    description: "Verify a job opportunity",
    icon: BriefcaseBusiness,
  },
  {
    id: "marketplace",
    title: "Marketplace",
    description: "Check a seller or listing",
    icon: ShoppingBag,
  },
];

const analysisSteps = [
  "Analyzing submitted content",
  "Checking suspicious patterns",
  "Evaluating threat signals",
  "Calculating risk score",
];

const scamExamples: Record<ScanType, string[]> = {
  message: [
    "Your bank account will be blocked in 30 minutes. Verify your account immediately using this link and share your OTP to prevent suspension.",
    "Congratulations! You have won a special cash reward. Pay a small processing fee to claim your prize today.",
    "Your parcel delivery is on hold. Confirm your personal details through this link to avoid cancellation.",
  ],

  url: [
    "https://example.com/account-verification",
    "https://example.com/claim-prize",
    "https://example.com/update-delivery",
  ],

  email: [
    "Subject: Urgent Account Verification Required\n\nDear Customer,\n\nYour account will be suspended today. Click the link below and provide your password and OTP to restore access immediately.\n\nRegards,\nAccount Security Team",

    "Subject: Congratulations! You Have Won a Prize\n\nDear Winner,\n\nYou have been selected for a special reward. Pay a processing fee before claiming your prize.\n\nRegards,\nRewards Team",

    "Subject: Delivery Confirmation Required\n\nDear Customer,\n\nYour parcel is waiting for confirmation. Please review the delivery details using the link provided.\n\nRegards,\nDelivery Support",
  ],

  phone: [
    "+91 00000 00000",
    "+91 11111 11111",
    "+91 22222 22222",
  ],

  job: [
    "Congratulations! You have been selected for a work-from-home job with a guaranteed high salary. Pay a registration fee before your interview to confirm your position.",

    "A recruiter offers a job without an interview and promises an unusually high salary. They ask you to pay a training fee before joining.",

    "You received a job offer from an unknown recruiter. They request your bank details and an upfront payment to process your appointment letter.",
  ],

  marketplace: [
    "Brand new smartphone available at an unusually low price. Seller requests advance payment through a personal payment account before shipping. No buyer protection is offered.",

    "A seller is offering a gaming laptop at a very low price. They ask for full payment before sharing product details or arranging delivery.",

    "A buyer wants to purchase your product but sends a suspicious payment confirmation and asks you to share a verification code.",
  ],
};

function getDetectedSignalIcon(signal: string) {
  const normalizedSignal = signal.toLowerCase();

  if (
    normalizedSignal.includes("urgency") ||
    normalizedSignal.includes("urgent")
  ) {
    return (
      <Clock3
        className="signal-icon signal-icon-urgency"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (
    normalizedSignal.includes("payment") ||
    normalizedSignal.includes("money")
  ) {
    return (
      <Wallet
        className="signal-icon signal-icon-payment"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (
    normalizedSignal.includes("prize") ||
    normalizedSignal.includes("reward")
  ) {
    return (
      <Gift
        className="signal-icon signal-icon-reward"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (
    normalizedSignal.includes("link") ||
    normalizedSignal.includes("website")
  ) {
    return (
      <Link2
        className="signal-icon signal-icon-link"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (
    normalizedSignal.includes("mobile") ||
    normalizedSignal.includes("phone number")
  ) {
    return (
      <Phone
        className="signal-icon signal-icon-phone"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (normalizedSignal.includes("repeated-digit")) {
    return (
      <Hash
        className="signal-icon signal-icon-repeated"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (
    normalizedSignal.includes("sensitive information") ||
    normalizedSignal.includes("account verification")
  ) {
    return (
      <KeyRound
        className="signal-icon signal-icon-sensitive"
        size={16}
        aria-hidden="true"
      />
    );
  }

  if (normalizedSignal.includes("threat")) {
    return (
      <ShieldAlert
        className="signal-icon signal-icon-threat"
        size={16}
        aria-hidden="true"
      />
    );
  }

  return (
    <AlertTriangle
      className="signal-icon signal-icon-default"
      size={16}
      aria-hidden="true"
    />
  );
}

function Scan() {
  const { token, isDemoMode } = useAuth();

  const [selectedType, setSelectedType] = useState<ScanType>("message");

  const [scanInput, dispatchScanInput] = useReducer(
    scanInputReducer,
    initialScanInputState
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [reportData, setReportData] = useState<ScanReportData | null>(null);
  const [historySaveError, setHistorySaveError] = useState("");
  const [localFallbackNotice, setLocalFallbackNotice] = useState(false);

  // Original content saving requires fresh consent for every scan.
  const [saveOriginalContent, setSaveOriginalContent] = useState(false);

  const [exampleIndexes, setExampleIndexes] = useState<
    Record<ScanType, number>
  >({
    message: 0,
    url: 0,
    email: 0,
    phone: 0,
    job: 0,
    marketplace: 0,
  });

  const analysisController = useRef<AbortController | null>(null);
  const analysisRequestId = useRef(0);

  const cancelAnalysis = () => {
    analysisRequestId.current += 1;
    analysisController.current?.abort();
    analysisController.current = null;
    setIsAnalyzing(false);
  };

  useEffect(() => {
    return () => {
      analysisRequestId.current += 1;
      analysisController.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isAnalyzing) return;

    const interval = window.setInterval(() => {
      setCurrentStep((previous) => {
        if (previous >= analysisSteps.length - 1) {
          window.clearInterval(interval);
          return previous;
        }

        return previous + 1;
      });
    }, 400);

    return () => window.clearInterval(interval);
  }, [isAnalyzing]);

  const handleTypeChange = (type: ScanType) => {
    cancelAnalysis();
    setHistorySaveError("");
    setLocalFallbackNotice(false);
    setSaveOriginalContent(false);
    setSelectedType(type);
    dispatchScanInput({ type: "reset" });
    setError("");
    setResult(null);
    setReportData(null);
  };

  const handleAnalyze = async () => {
    if (isScanInputBlocked(scanInput)) {
      return;
    }

    if (!scanInput.value.trim()) {
      setError("Please enter something to analyze first.");
      return;
    }

    if (scanInput.value.length > MAX_SCAN_TEXT_LENGTH) {
      setError(
        `Please keep the content to ${MAX_SCAN_TEXT_LENGTH.toLocaleString()} characters or fewer.`
      );
      return;
    }

    setError("");
    setHistorySaveError("");
    setLocalFallbackNotice(false);
    setResult(null);
    setReportData(null);
    setCurrentStep(0);
    setIsAnalyzing(true);

    const requestId = ++analysisRequestId.current;
    const controller = new AbortController();
    analysisController.current = controller;

    try {
      const submission = await submitScan(
        token,
        {
          type: selectedType,
          text: scanInput.value,
          ...(scanInput.uploadedPdfName
            ? { fileName: scanInput.uploadedPdfName }
            : {}),
          saveOriginalContent: Boolean(token && saveOriginalContent),
        },
        controller.signal
      );

      if (requestId === analysisRequestId.current) {
        const { analysis, createdAt } = submission;

        setLocalFallbackNotice(submission.source === "local-fallback");

        if (
          submission.source !== "account" &&
          submission.historySaved === false
        ) {
          setHistorySaveError(
            "Scan completed, but its summary could not be saved. Check browser storage settings."
          );
        }

        setResult(analysis);

        setReportData({
          type: selectedType,
          score: analysis.score,
          level: analysis.level,
          signals: analysis.signals,
          explanation: analysis.explanation,
          recommendations: [analysis.recommendation],
          createdAt,
          ...(scanInput.uploadedPdfName
            ? { fileName: scanInput.uploadedPdfName }
            : {}),
        });

        // Consent applies to this scan only.
        setSaveOriginalContent(false);
      }
    } catch (requestError) {
      if (
        controller.signal.aborted ||
        requestId !== analysisRequestId.current
      ) {
        return;
      }

      setError(
        requestError instanceof Error
          ? requestError.message
          : "The scan could not be completed. Please try again."
      );
    } finally {
      if (requestId === analysisRequestId.current) {
        analysisController.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const handleTryExample = () => {
    cancelAnalysis();
    setHistorySaveError("");
    setLocalFallbackNotice(false);
    setSaveOriginalContent(false);

    const examples = scamExamples[selectedType];
    const currentIndex = exampleIndexes[selectedType];

    dispatchScanInput({
      type: "input-changed",
      value: examples[currentIndex],
    });

    setExampleIndexes((previous) => ({
      ...previous,
      [selectedType]: (currentIndex + 1) % examples.length,
    }));

    setError("");
    setResult(null);
    setReportData(null);
  };

  const getPlaceholder = () => {
    switch (selectedType) {
      case "url":
        return "https://example.com/suspicious-link";
      case "email":
        return "Paste the email content, sender details, or suspicious email text here...";
      case "phone":
        return "+91 98765 43210";
      case "job":
        return "Paste the job offer, recruiter message, salary details, payment request, or other information here...";
      case "marketplace":
        return "Paste the marketplace listing, seller message, payment request, or product details here...";
      default:
        return "Paste the suspicious message here...\n\nExample: Congratulations! You have won ₹50,000. Click this link immediately to claim your reward.";
    }
  };

  const getInputTitle = () => {
    switch (selectedType) {
      case "url":
        return "Suspicious URL";
      case "phone":
        return "Phone number";
      case "email":
        return "Email content";
      case "job":
        return "Job offer details";
      case "marketplace":
        return "Listing or seller details";
      default:
        return "Suspicious message";
    }
  };

  const getInputDescription = () => {
    switch (selectedType) {
      case "url":
        return "Paste the complete link you want ScamShield to check.";
      case "phone":
        return "Enter the phone number that contacted you.";
      case "email":
        return "Paste the suspicious email content or relevant details.";
      case "job":
        return "Include the recruiter message, payment request, salary promise or other details.";
      case "marketplace":
        return "Include the listing, seller conversation or payment instructions.";
      default:
        return "Paste the message exactly as you received it. Don't edit suspicious wording.";
    }
  };

  const resultRiskClass = result
    ? getRiskBandForLevel(result.level).resultClass
    : null;

  return (
    <main className="scan-page">
      <section className="scan-hero">
        <div className="scan-hero-icon">
          <ShieldCheck size={28} />
        </div>

        <div>
          <p className="eyebrow">SCAM ANALYZER</p>
          <h1>Check before you trust it.</h1>

          <p className="scan-hero-description">
            Submit a suspicious message, link, phone number or offer and
            ScamShield will look for common scam signals.
          </p>
        </div>
      </section>

      <section className="scanner-card">
        <div className="scanner-card-header">
          <div>
            <span className="scanner-step-label">01 / INSPECTION TYPE</span>
            <h2>Choose what you are reviewing.</h2>
            <p>Select the closest match. ScamShield will use the relevant checks.</p>
          </div>

          <div className="scanner-security-badge">
            <ShieldCheck size={16} />
            {isDemoMode
              ? "Local history"
              : token
                ? "Account scan history"
                : "Guest scan"}
          </div>
        </div>

        <div className="scan-options">
          {scanOptions.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedType === option.id;

            return (
              <button
                key={option.id}
                type="button"
                className={`scan-option ${isSelected ? "active" : ""}`}
                onClick={() => handleTypeChange(option.id)}
                aria-pressed={isSelected}
              >
                <span className="scan-option-icon">
                  <Icon size={20} />
                </span>

                <span className="scan-option-content">
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
              </button>
            );
          })}
        </div>

        <div className="scanner-divider" />

        {!isAnalyzing ? (
          <div className="scanner-input-section">
            <div className="scanner-input-heading">
              <div>
                <span className="scanner-step-label">02 / CONTENT REVIEW</span>
                <label htmlFor="scan-input">{getInputTitle()}</label>
                <p>{getInputDescription()}</p>
              </div>

              <FileText size={20} />
            </div>

            {selectedType === "phone" || selectedType === "url" ? (
              <input
                id="scan-input"
                type={selectedType === "url" ? "url" : "tel"}
                value={scanInput.value}
                onChange={(event) => {
                  cancelAnalysis();
                  dispatchScanInput({
                    type: "input-changed",
                    value: event.target.value,
                  });
                  setHistorySaveError("");
                  setSaveOriginalContent(false);
                  setResult(null);
                  setReportData(null);
                  setError("");
                }}
                placeholder={getPlaceholder()}
                className="scanner-input"
                disabled={scanInput.pdfStatus === "extracting"}
              />
            ) : (
              <textarea
                id="scan-input"
                value={scanInput.value}
                onChange={(event) => {
                  cancelAnalysis();
                  dispatchScanInput({
                    type: "input-changed",
                    value: event.target.value,
                  });
                  setHistorySaveError("");
                  setSaveOriginalContent(false);
                  setResult(null);
                  setReportData(null);
                  setError("");
                }}
                placeholder={getPlaceholder()}
                className="scanner-textarea"
                rows={9}
                disabled={scanInput.pdfStatus === "extracting"}
              />
            )}

            {selectedType === "job" && (
              <PdfOfferLetterUpload
                onFileSelectionStart={() => {
                  cancelAnalysis();
                  dispatchScanInput({ type: "pdf-selection-started" });
                  setHistorySaveError("");
                  setSaveOriginalContent(false);
                  setResult(null);
                  setReportData(null);
                  setError("");
                }}
                onTextExtracted={(text, fileName) => {
                  dispatchScanInput({
                    type: "pdf-extraction-succeeded",
                    text,
                    fileName,
                  });
                  setError("");
                  setHistorySaveError("");
                  setSaveOriginalContent(false);
                  setResult(null);
                  setReportData(null);
                }}
                onExtractionError={() => {
                  dispatchScanInput({ type: "pdf-extraction-failed" });
                }}
              />
            )}

            {token && (
              <div
                className="save-original-consent"
                style={{
                  marginTop: "18px",
                  padding: "14px",
                  border: "1px solid var(--border-color, #d1d5db)",
                  borderRadius: "10px",
                }}
              >
                <label
                  htmlFor="save-original-content"
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "10px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    id="save-original-content"
                    type="checkbox"
                    checked={saveOriginalContent}
                    onChange={(event) =>
                      setSaveOriginalContent(event.target.checked)
                    }
                    style={{
                      marginTop: "4px",
                      width: "16px",
                      height: "16px",
                      flexShrink: 0,
                    }}
                  />

                  <span>
                    <strong>Save original submitted content in my history</strong>
                    <span
                      style={{
                        display: "block",
                        marginTop: "5px",
                        fontSize: "13px",
                        lineHeight: 1.5,
                      }}
                    >
                      If selected, the message or extracted PDF text will be
                      stored with this scan so you can view it later in Scan
                      History. You can delete the scan from your history.
                    </span>
                  </span>
                </label>

                <p
                  style={{
                    margin: "10px 0 0 26px",
                    fontSize: "12px",
                    lineHeight: 1.5,
                  }}
                >
                  Do not save passwords, OTPs, PINs or banking credentials.
                  Leave this unchecked if you do not want the original content
                  stored.
                </p>
              </div>
            )}

            {error && (
              <div className="scanner-error" role="alert">
                <AlertTriangle size={17} />
                {error}
              </div>
            )}

            <div className="scanner-action-row">
              <button
                type="button"
                className="example-button"
                onClick={handleTryExample}
                disabled={scanInput.pdfStatus === "extracting"}
              >
                <Search size={16} />
                Try an example
              </button>

              <span className="scanner-hint">
                <ShieldCheck size={16} />
                {isDemoMode
                  ? "Original content is not saved."
                  : token
                    ? "Scan analysis is saved to your account. Original content is saved only if you opt in."
                    : (
                      <>
                        Guest scans stay in this browser.{" "}
                        <Link to="/login">Sign in</Link> to sync scan history.
                        Original content is not saved.
                      </>
                    )}
              </span>

              <button
                type="button"
                className="analyze-button"
                onClick={handleAnalyze}
                disabled={isScanInputBlocked(scanInput)}
              >
                <Search size={19} />
                Analyze for threats
              </button>
            </div>
          </div>
        ) : (
          <div className="analysis-loading">
            <div className="loading-shield">
              <Loader2 size={32} className="spin" />
            </div>

            <h3>Analyzing your submission...</h3>

            <p>
              ScamShield is checking multiple signals before calculating the
              risk level.
            </p>

            <div className="analysis-steps">
              {analysisSteps.map((step, index) => {
                const completed = index < currentStep;
                const current = index === currentStep;

                return (
                  <div
                    key={step}
                    className={`analysis-step ${
                      completed ? "completed" : ""
                    } ${current ? "current" : ""}`}
                  >
                    <span className="analysis-step-icon">
                      {completed ? (
                        <CheckCircle2 size={18} />
                      ) : current ? (
                        <Loader2 size={18} className="spin" />
                      ) : (
                        <span className="step-dot" />
                      )}
                    </span>

                    <span>{step}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {result && !isAnalyzing && (
          <div
            className={`scan-result ${resultRiskClass}`}
            aria-live="polite"
          >
            <div className="scan-result-header">
              <div className="scan-result-icon">
                {resultRiskClass === "high" ? (
                  <ShieldAlert size={28} />
                ) : resultRiskClass === "medium" ? (
                  <AlertTriangle size={28} />
                ) : (
                  <ShieldCheck size={28} />
                )}
              </div>

              <div>
                <p className="eyebrow">ANALYSIS COMPLETE</p>
                <h2>{result.level} Risk</h2>
              </div>

              <span className="result-header-meta">
                <span />
                {localFallbackNotice
                  ? "Local scan · Not saved to account"
                  : isDemoMode
                    ? "Local rule-based review"
                    : token
                      ? "Saved to your account"
                      : "Guest, local rule-based review"}
              </span>
            </div>

            <div className="scan-result-layout">
              <section className="scan-result-score-panel">
                <div className="result-panel-label">
                  <span>RISK ASSESSMENT</span>
                  <strong className={`result-risk-chip ${resultRiskClass}`}>
                    {result.level}
                  </strong>
                </div>

                <div className="risk-score">
                  <div className="risk-score-number">
                    {result.score}
                    <span>/100</span>
                  </div>

                  <div className="risk-score-bar">
                    <div
                      className={`risk-score-fill ${resultRiskClass}`}
                      style={{ width: `${result.score}%` }}
                    />
                  </div>

                  <p>Combined risk score</p>
                </div>

                <div className="result-explanation">
                  <h3>What this means</h3>
                  <p>{result.explanation}</p>
                </div>
              </section>

              <div className="scan-result-detail-panel">
                <div className="result-signals">
                  <div className="result-section-heading">
                    <h3>Detected signals</h3>
                    <span>{result.signals.length}</span>
                  </div>

                  {result.signals.map((signal, index) => (
                    <div className="result-signal" key={index}>
                      {getDetectedSignalIcon(signal)}
                      <span>{signal}</span>
                    </div>
                  ))}
                </div>

                <div className="result-recommendation">
                  <ShieldCheck size={20} />
                  <div>
                    <strong>Recommended next step</strong>
                    <p>{result.recommendation}</p>
                  </div>
                </div>
              </div>
            </div>

            {scanInput.uploadedPdfName && (
              <details className="extracted-text-details">
                <summary>
                  Review extracted text from {scanInput.uploadedPdfName}
                </summary>
                <pre>{scanInput.value}</pre>
              </details>
            )}

            <p className="result-disclaimer">
              This is a rule-based analysis, not a verified scam detection
              service. A low score does not guarantee safety.
            </p>

            {reportData && <DownloadScanReportButton report={reportData} />}

            {localFallbackNotice && (
              <p className="history-save-notice" role="status">
                <AlertTriangle size={16} />
                The backend was unavailable. This scan was completed locally and
                is not saved to your account.
              </p>
            )}

            {historySaveError && (
              <p className="history-save-notice" role="status">
                <AlertTriangle size={16} />
                {historySaveError}
              </p>
            )}
          </div>
        )}
      </section>

      <section className="checks-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THREAT SIGNALS</p>
            <h2>What ScamShield checks</h2>
          </div>

          <p>
            We look for multiple warning signs instead of relying on a single
            keyword.
          </p>
        </div>

        <div className="checks-grid">
          <div className="check-card">
            <div className="check-card-icon">
              <Timer size={21} />
            </div>

            <h3>Urgency & pressure</h3>

            <p>
              Detects language designed to make you act quickly without
              thinking.
            </p>

            <span>“Act now” · “Limited time”</span>
          </div>

          <div className="check-card">
            <div className="check-card-icon">
              <Banknote size={21} />
            </div>

            <h3>Payment requests</h3>

            <p>
              Looks for unexpected requests for fees, transfers, UPI payments
              or gift cards.
            </p>

            <span>UPI · Fees · Transfers</span>
          </div>

          <div className="check-card">
            <div className="check-card-icon">
              <KeyRound size={21} />
            </div>

            <h3>Sensitive information</h3>

            <p>
              Identifies requests for OTPs, passwords, PINs or financial
              information.
            </p>

            <span>OTP · PIN · Passwords</span>
          </div>

          <div className="check-card">
            <div className="check-card-icon">
              <Link2 size={21} />
            </div>

            <h3>Suspicious links</h3>

            <p>
              Detects links and potentially suspicious website patterns.
            </p>

            <span>Domains · Links · Redirects</span>
          </div>
        </div>
      </section>

      <section className="analysis-info-section">
        <div className="analysis-info-header">
          <div className="analysis-info-icon">
            <ShieldAlert size={22} />
          </div>

          <div>
            <p className="eyebrow">EXPLAINABLE ANALYSIS</p>
            <h2>We don't just say “scam”.</h2>

            <p>
              ScamShield explains the signals behind a risk assessment so you
              can make a safer decision.
            </p>
          </div>
        </div>

        <div className="analysis-flow">
          <div className="flow-item">
            <span>01</span>
            <strong>Content</strong>
            <small>Understand what was submitted</small>
          </div>

          <div className="flow-line" />

          <div className="flow-item">
            <span>02</span>
            <strong>Patterns</strong>
            <small>Find suspicious language and behavior</small>
          </div>

          <div className="flow-line" />

          <div className="flow-item">
            <span>03</span>
            <strong>Signals</strong>
            <small>Combine multiple risk indicators</small>
          </div>

          <div className="flow-line" />

          <div className="flow-item">
            <span>04</span>
            <strong>Risk</strong>
            <small>Calculate and explain the result</small>
          </div>
        </div>
      </section>

      <section className="scan-safety-note">
        <div className="scan-safety-icon">
          <AlertTriangle size={20} />
        </div>

        <div>
          <strong>Never share passwords, OTPs or banking PINs.</strong>

          <p>
            ScamShield helps identify suspicious signals, but you should never
            provide sensitive credentials to anyone asking unexpectedly.
          </p>
        </div>
      </section>
    </main>
  );
}

export default Scan;
