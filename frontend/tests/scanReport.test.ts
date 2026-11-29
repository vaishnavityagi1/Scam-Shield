// Runtime validation coverage for: privacy-safe scan report generation
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadScanReport } from "../src/services/scanReport";

const pdfMock = vi.hoisted(() => {
  const text = vi.fn();
  const save = vi.fn();
  const pdf = {
    internal: {
      pageSize: {
        getWidth: () => 595.28,
        getHeight: () => 841.89,
      },
    },
    addPage: vi.fn(),
    circle: vi.fn(),
    getNumberOfPages: vi.fn(() => 1),
    line: vi.fn(),
    rect: vi.fn(),
    roundedRect: vi.fn(),
    save,
    setDrawColor: vi.fn(),
    setFillColor: vi.fn(),
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    setPage: vi.fn(),
    setTextColor: vi.fn(),
    splitTextToSize: vi.fn((value: string) => [value]),
    text,
  };

  return { pdf, save, text };
});

vi.mock("jspdf", () => ({
  jsPDF: vi.fn(function MockJsPdf() {
    return pdfMock.pdf;
  }),
}));

const report = {
  type: "job",
  score: 72,
  level: "High",
  signals: ["An upfront registration fee was requested"],
  explanation: "The offer contains multiple suspicious patterns.",
  recommendations: ["Verify the recruiter through an official source."],
  createdAt: "2026-01-21T11:30:00.000Z",
  fileName: "offer-letter.pdf",
} as const;

afterEach(() => {
  pdfMock.text.mockClear();
  pdfMock.save.mockClear();
  vi.restoreAllMocks();
});

describe("scan report generation", () => {
  it("exports the analysis summary and excludes submitted content", () => {
    const submittedContent = "PRIVATE_SUBMISSION_SHOULD_NOT_APPEAR";

    downloadScanReport({
      ...report,
      submittedContent,
    });

    const renderedText = pdfMock.text.mock.calls
      .flatMap(([value]) =>
        Array.isArray(value) ? value.map(String) : [String(value)]
      )
      .join("\n");

    expect(renderedText).toContain("SCAMSHIELD");
    expect(renderedText).toContain("72");
    expect(renderedText).toContain("An upfront registration fee was requested");
    expect(renderedText).toContain("Verify the recruiter through an official source.");
    expect(renderedText).toContain("offer-letter.pdf");
    expect(renderedText).not.toContain(submittedContent);
    expect(pdfMock.save).toHaveBeenCalledWith(
      "scamshield-report-2026-01-21.pdf"
    );
  });

  it("rejects incomplete scan data instead of creating a misleading report", () => {
    expect(() =>
      downloadScanReport({
        ...report,
        signals: [],
      })
    ).toThrow("This scan does not contain enough data to create a report.");
  });
});
