import { describe, expect, it } from "vitest";
import {
  initialScanInputState,
  isScanInputBlocked,
  scanInputReducer,
} from "../src/utils/scanInputState";

describe("PDF replacement scan state", () => {
  it("clears a valid PDF's text and filename as soon as a replacement starts", () => {
    const validPdfState = scanInputReducer(initialScanInputState, {
      type: "pdf-extraction-succeeded",
      text: "previous offer text",
      fileName: "valid-offer.pdf",
    });

    const replacementState = scanInputReducer(validPdfState, {
      type: "pdf-selection-started",
    });

    expect(replacementState).toEqual({
      value: "",
      uploadedPdfName: "",
      pdfStatus: "extracting",
    });
    expect(isScanInputBlocked(replacementState)).toBe(true);
  });

  it("keeps the scanner blocked and empty when the replacement PDF fails", () => {
    const validPdfState = scanInputReducer(initialScanInputState, {
      type: "pdf-extraction-succeeded",
      text: "previous offer text",
      fileName: "valid-offer.pdf",
    });
    const replacementState = scanInputReducer(validPdfState, {
      type: "pdf-selection-started",
    });
    const failedState = scanInputReducer(replacementState, {
      type: "pdf-extraction-failed",
    });

    expect(failedState).toEqual({
      value: "",
      uploadedPdfName: "",
      pdfStatus: "error",
    });
    expect(isScanInputBlocked(failedState)).toBe(true);
  });

  it("allows intentionally entered job text after a PDF error", () => {
    const failedState = scanInputReducer(initialScanInputState, {
      type: "pdf-extraction-failed",
    });
    const manualTextState = scanInputReducer(failedState, {
      type: "input-changed",
      value: "A manually entered job offer",
    });

    expect(manualTextState.value).toBe("A manually entered job offer");
    expect(manualTextState.uploadedPdfName).toBe("");
    expect(isScanInputBlocked(manualTextState)).toBe(false);
  });
});
