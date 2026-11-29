// Runtime validation coverage for: browser-side PDF offer-letter extraction
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const pdfjsMock = vi.hoisted(() => {
  const firstPage = {
    cleanup: vi.fn(),
    getTextContent: vi.fn(async () => ({
      items: [{ str: "Job offer" }, { str: "" }],
    })),
  };
  const secondPage = {
    cleanup: vi.fn(),
    getTextContent: vi.fn(async () => ({
      items: [{ str: "registration fee requested" }],
    })),
  };
  const pdf = {
    numPages: 2,
    getPage: vi.fn(async (pageNumber: number) =>
      pageNumber === 1 ? firstPage : secondPage
    ),
  };
  const loadingTask = {
    destroy: vi.fn(async () => undefined),
    promise: Promise.resolve(pdf),
  };

  return {
    firstPage,
    getDocument: vi.fn(() => loadingTask),
    GlobalWorkerOptions: { workerSrc: "" },
    loadingTask,
    pdf,
    secondPage,
  };
});

vi.mock("pdfjs-dist", () => ({
  getDocument: pdfjsMock.getDocument,
  GlobalWorkerOptions: pdfjsMock.GlobalWorkerOptions,
}));

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "test-pdf-worker.js",
}));

import { extractPdfText } from "../src/services/pdfText";

beforeEach(() => {
  pdfjsMock.loadingTask.promise = Promise.resolve(pdfjsMock.pdf);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("PDF offer-letter text extraction", () => {
  it("extracts selectable text across pages and releases the PDF document", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "offer.pdf", {
      type: "application/pdf",
    });

    await expect(extractPdfText(file)).resolves.toBe(
      "Job offer\nregistration fee requested"
    );
    expect(pdfjsMock.GlobalWorkerOptions.workerSrc).toBe("test-pdf-worker.js");
    expect(pdfjsMock.getDocument).toHaveBeenCalledWith({
      data: expect.any(Uint8Array),
    });
    expect(pdfjsMock.firstPage.cleanup).toHaveBeenCalledOnce();
    expect(pdfjsMock.secondPage.cleanup).toHaveBeenCalledOnce();
    expect(pdfjsMock.loadingTask.destroy).toHaveBeenCalledOnce();
  });

  it("rejects non-PDF and empty files before invoking the parser", async () => {
    const textFile = new File(["not a PDF"], "offer.txt", {
      type: "text/plain",
    });
    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });

    await expect(extractPdfText(textFile)).rejects.toThrow(
      "Choose a PDF file to scan."
    );
    await expect(extractPdfText(emptyPdf)).rejects.toThrow(
      "This PDF file is empty."
    );
    expect(pdfjsMock.getDocument).not.toHaveBeenCalled();
  });

  it("reports malformed PDFs without leaking parser internals", async () => {
    pdfjsMock.loadingTask.promise = Promise.reject(
      new Error("Synthetic parser failure")
    );
    const file = new File([new Uint8Array([0])], "broken.pdf", {
      type: "application/pdf",
    });

    await expect(extractPdfText(file)).rejects.toThrow(
      "This PDF is invalid, damaged, or could not be read."
    );
    expect(pdfjsMock.loadingTask.destroy).toHaveBeenCalledOnce();
  });
});
