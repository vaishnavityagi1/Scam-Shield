export type PdfSelectionStatus =
  | "idle"
  | "extracting"
  | "ready"
  | "error";

export interface ScanInputState {
  value: string;
  uploadedPdfName: string;
  pdfStatus: PdfSelectionStatus;
}

export type ScanInputAction =
  | { type: "reset" }
  | { type: "input-changed"; value: string }
  | { type: "pdf-selection-started" }
  | { type: "pdf-extraction-succeeded"; text: string; fileName: string }
  | { type: "pdf-extraction-failed" };

export const initialScanInputState: ScanInputState = {
  value: "",
  uploadedPdfName: "",
  pdfStatus: "idle",
};

export function scanInputReducer(
  state: ScanInputState,
  action: ScanInputAction
): ScanInputState {
  switch (action.type) {
    case "reset":
      return {
        ...state,
        value: "",
        uploadedPdfName: "",
        pdfStatus: "idle",
      };
    case "input-changed":
      return {
        value: action.value,
        uploadedPdfName: "",
        pdfStatus: "idle",
      };
    case "pdf-selection-started":
      return {
        value: "",
        uploadedPdfName: "",
        pdfStatus: "extracting",
      };
    case "pdf-extraction-succeeded":
      return {
        value: action.text,
        uploadedPdfName: action.fileName,
        pdfStatus: "ready",
      };
    case "pdf-extraction-failed":
      return {
        value: "",
        uploadedPdfName: "",
        pdfStatus: "error",
      };
  }
}

export function isScanInputBlocked(state: ScanInputState): boolean {
  return state.pdfStatus === "extracting" || state.pdfStatus === "error";
}
