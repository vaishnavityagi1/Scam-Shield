import { jsPDF } from "jspdf";
import type { RiskLevel } from "../utils/risk";
import type { ScanType } from "./scanHistory";
import { scanTypeLabels } from "../utils/scanHistoryPresentation";

export interface ScanReportData {
  type: ScanType;
  score: number;
  level: RiskLevel;
  signals: string[];
  explanation: string;
  recommendations: string[];
  createdAt: string;
  fileName?: string;
}

const pageMargin = 48;
const footerHeight = 42;
const lineHeight = 14;

function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function getRiskColors(level: RiskLevel): {
  foreground: [number, number, number];
  background: [number, number, number];
} {
  if (level === "High" || level === "Critical") {
    return {
      foreground: [176, 54, 76],
      background: [255, 237, 241],
    };
  }

  if (level === "Moderate") {
    return {
      foreground: [151, 99, 22],
      background: [255, 246, 224],
    };
  }

  return {
    foreground: [28, 121, 97],
    background: [230, 248, 241],
  };
}

function formatScanDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function makeReportFileName(value: string): string {
  const date = new Date(value);
  const datePart = Number.isNaN(date.getTime())
    ? new Date().toISOString().slice(0, 10)
    : date.toISOString().slice(0, 10);

  return `scamshield-report-${datePart}.pdf`;
}

export function downloadScanReport(report: ScanReportData): void {
  if (
    !Number.isFinite(report.score) ||
    report.score < 0 ||
    report.score > 100 ||
    report.signals.length === 0 ||
    report.recommendations.length === 0
  ) {
    throw new Error("This scan does not contain enough data to create a report.");
  }

  const document = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const contentWidth = pageWidth - pageMargin * 2;
  const riskColors = getRiskColors(report.level);
  const scannedAt = formatScanDate(report.createdAt);
  let cursorY = 0;

  const addContinuationPage = () => {
    document.addPage();
    document.setFillColor(7, 19, 41);
    document.rect(0, 0, pageWidth, 54, "F");
    document.setTextColor(255, 255, 255);
    document.setFont("helvetica", "bold");
    document.setFontSize(11);
    document.text("SCAMSHIELD", pageMargin, 33);
    document.setFont("helvetica", "normal");
    document.setFontSize(9);
    document.setTextColor(190, 208, 231);
    document.text("Security scan report - continued", pageWidth - pageMargin, 33, {
      align: "right",
    });
    cursorY = 80;
  };

  const ensureSpace = (height: number) => {
    if (cursorY + height > pageHeight - footerHeight) {
      addContinuationPage();
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(32);
    document.setFont("helvetica", "bold");
    document.setFontSize(12);
    document.setTextColor(18, 53, 91);
    document.text(title, pageMargin, cursorY);
    cursorY += 18;
    document.setDrawColor(216, 228, 241);
    document.line(pageMargin, cursorY, pageWidth - pageMargin, cursorY);
    cursorY += 13;
  };

  const addParagraph = (value: string, color: [number, number, number]) => {
    const lines = document.splitTextToSize(normalizeText(value), contentWidth);
    document.setFont("helvetica", "normal");
    document.setFontSize(10);
    document.setTextColor(...color);

    for (const line of lines) {
      ensureSpace(lineHeight);
      document.text(line, pageMargin, cursorY);
      cursorY += lineHeight;
    }

    cursorY += 5;
  };

  const addBullet = (value: string, index: number) => {
    const lines = document.splitTextToSize(
      normalizeText(value),
      contentWidth - 24
    );
    ensureSpace(lines.length * lineHeight + 8);
    document.setFillColor(0, 165, 190);
    document.circle(pageMargin + 4, cursorY - 3, 3, "F");
    document.setFont("helvetica", "bold");
    document.setFontSize(9);
    document.setTextColor(18, 92, 153);
    document.text(`${index + 1}.`, pageMargin + 14, cursorY);
    document.setFont("helvetica", "normal");
    document.setFontSize(10);
    document.setTextColor(57, 75, 99);

    for (const line of lines) {
      ensureSpace(lineHeight);
      document.text(line, pageMargin + 29, cursorY);
      cursorY += lineHeight;
    }

    cursorY += 7;
  };

  document.setFillColor(7, 19, 41);
  document.rect(0, 0, pageWidth, 154, "F");
  document.setFillColor(18, 104, 255);
  document.roundedRect(pageMargin, 28, 38, 38, 10, 10, "F");
  document.setFont("helvetica", "bold");
  document.setFontSize(20);
  document.setTextColor(255, 255, 255);
  document.text("S", pageMargin + 13, 54);
  document.setFontSize(15);
  document.text("SCAMSHIELD", pageMargin + 50, 43);
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.setTextColor(171, 194, 221);
  document.text("Safer digital decisions", pageMargin + 50, 59);
  document.setFont("helvetica", "bold");
  document.setFontSize(20);
  document.setTextColor(245, 249, 255);
  document.text("Security scan report", pageMargin, 111);
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.setTextColor(171, 194, 221);
  document.text(`Scanned ${scannedAt}`, pageWidth - pageMargin, 111, {
    align: "right",
  });

  cursorY = 190;
  addSectionHeading("Assessment overview");
  document.setFillColor(247, 250, 254);
  document.setDrawColor(222, 232, 243);
  document.roundedRect(pageMargin, cursorY - 3, contentWidth, 112, 12, 12, "FD");
  document.setFont("helvetica", "bold");
  document.setFontSize(9);
  document.setTextColor(104, 125, 151);
  document.text("RISK SCORE", pageMargin + 18, cursorY + 19);
  document.setFontSize(31);
  document.setTextColor(17, 43, 76);
  document.text(String(report.score), pageMargin + 18, cursorY + 54);
  document.setFont("helvetica", "normal");
  document.setFontSize(10);
  document.setTextColor(104, 125, 151);
  document.text("/ 100", pageMargin + 67, cursorY + 54);
  document.setFillColor(...riskColors.background);
  document.roundedRect(
    pageWidth - pageMargin - 116,
    cursorY + 13,
    98,
    25,
    12,
    12,
    "F"
  );
  document.setFont("helvetica", "bold");
  document.setFontSize(9);
  document.setTextColor(...riskColors.foreground);
  document.text(`${report.level.toUpperCase()} RISK`, pageWidth - pageMargin - 67, cursorY + 29, {
    align: "center",
  });
  document.setFillColor(225, 233, 243);
  document.roundedRect(pageMargin + 18, cursorY + 70, contentWidth - 36, 7, 4, 4, "F");
  if (report.score > 0) {
    document.setFillColor(18, 104, 255);
    document.roundedRect(
      pageMargin + 18,
      cursorY + 70,
      ((contentWidth - 36) * report.score) / 100,
      7,
      4,
      4,
      "F"
    );
  }
  cursorY += 126;

  addParagraph(`Scan type: ${scanTypeLabels[report.type]}`, [57, 75, 99]);

  if (report.fileName) {
    addParagraph(`PDF offer letter: ${normalizeText(report.fileName)}`, [
      57,
      75,
      99,
    ]);
  }

  addSectionHeading("Explanation");
  addParagraph(report.explanation, [57, 75, 99]);

  addSectionHeading("Detected signals");
  report.signals.forEach(addBullet);

  addSectionHeading("Safety recommendations");
  report.recommendations.forEach(addBullet);

  for (let pageNumber = 1; pageNumber <= document.getNumberOfPages(); pageNumber += 1) {
    document.setPage(pageNumber);
    document.setDrawColor(222, 232, 243);
    document.line(
      pageMargin,
      pageHeight - footerHeight,
      pageWidth - pageMargin,
      pageHeight - footerHeight
    );
    document.setFont("helvetica", "normal");
    document.setFontSize(8);
    document.setTextColor(108, 126, 147);
    document.text(
      "Rule-based guidance only. Submitted message and PDF contents are excluded.",
      pageMargin,
      pageHeight - 24
    );
    document.text(
      `Page ${pageNumber} of ${document.getNumberOfPages()}`,
      pageWidth - pageMargin,
      pageHeight - 24,
      { align: "right" }
    );
  }

  document.save(makeReportFileName(report.createdAt));
}
