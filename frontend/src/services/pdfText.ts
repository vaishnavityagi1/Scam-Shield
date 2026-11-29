export const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 100;

export async function extractPdfText(file: File): Promise<string> {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error("Choose a PDF file to scan.");
  }

  if (file.size === 0) {
    throw new Error("This PDF file is empty.");
  }

  if (file.size > MAX_PDF_SIZE_BYTES) {
    throw new Error("PDF files must be 10 MB or smaller.");
  }

  const [{ getDocument, GlobalWorkerOptions }, { default: pdfWorker }] =
    await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);

  GlobalWorkerOptions.workerSrc = pdfWorker;
  const loadingTask = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  });

  try {
    const pdf = await loadingTask.promise;

    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new Error("PDF offer letters must contain 100 pages or fewer.");
    }

    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean)
        .join(" ");

      if (pageText) {
        pages.push(pageText);
      }

      page.cleanup();
    }

    const extractedText = pages.join("\n").trim();

    if (!extractedText) {
      throw new Error(
        "No selectable text was found. This may be a scanned image PDF."
      );
    }

    return extractedText;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith("PDF offer letters") ||
        error.message.startsWith("No selectable text"))
    ) {
      throw error;
    }

    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("password")
    ) {
      throw new Error("Password-protected PDFs are not supported.", {
        cause: error,
      });
    }

    throw new Error("This PDF is invalid, damaged, or could not be read.", {
      cause: error,
    });
  } finally {
    await loadingTask.destroy();
  }
}
