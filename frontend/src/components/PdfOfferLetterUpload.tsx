import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import { extractPdfText, MAX_PDF_SIZE_BYTES } from "../services/pdfText";

interface PdfOfferLetterUploadProps {
  onFileSelectionStart: () => void;
  onTextExtracted: (text: string, fileName: string) => void;
  onExtractionError: () => void;
}

export default function PdfOfferLetterUpload({
  onFileSelectionStart,
  onTextExtracted,
  onExtractionError,
}: PdfOfferLetterUploadProps) {
  const [isExtracting, setIsExtracting] = useState(false);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [isDragActive, setIsDragActive] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    return () => {
      requestId.current += 1;
    };
  }, []);

  const processFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }

    const currentRequestId = requestId.current + 1;
    requestId.current = currentRequestId;
    setError("");
    setFileName("");
    setIsExtracting(true);
    onFileSelectionStart();

    try {
      const text = await extractPdfText(file);

      if (requestId.current === currentRequestId) {
        setFileName(file.name);
        onTextExtracted(text, file.name);
      }
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to extract text from this PDF."
        );
        onExtractionError();
      }
    } finally {
      if (requestId.current === currentRequestId) {
        setIsExtracting(false);
      }
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    void processFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragActive(false);

    if (!isExtracting) {
      void processFile(event.dataTransfer.files[0]);
    }
  };

  return (
    <div
      className={`pdf-upload ${isDragActive ? "is-drag-active" : ""}`}
      onDragEnter={(event) => {
        event.preventDefault();
        if (!isExtracting) setIsDragActive(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setIsDragActive(false);
        }
      }}
      onDrop={handleDrop}
      aria-busy={isExtracting}
    >
      <div className="pdf-upload-heading">
        <div className="pdf-upload-icon">
          <FileText size={22} />
        </div>

        <div className="pdf-upload-copy">
          <strong>Review a job offer PDF</strong>
          <span>
            Text is extracted in this browser and the PDF is never uploaded.
            Signed-in scans send extracted text for analysis without saving it.
          </span>
          <small>
            PDF only · Up to {MAX_PDF_SIZE_BYTES / (1024 * 1024)} MB
          </small>
        </div>
      </div>

      <div className="pdf-upload-action">
        <input
          id="offer-letter-pdf"
          className="pdf-file-input"
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          disabled={isExtracting}
        />
        <label
          className="pdf-upload-button"
          htmlFor="offer-letter-pdf"
          aria-disabled={isExtracting}
        >
          {isExtracting ? (
            <>
              <Loader2 className="spin" size={16} />
              Extracting
            </>
          ) : (
            <>
              <Upload size={16} />
              Browse files
            </>
          )}
        </label>
      </div>

      {isExtracting && (
        <div className="pdf-upload-status" role="status" aria-live="polite">
          <span className="pdf-progress-track">
            <span className="pdf-progress-fill" />
          </span>
          Reading document text in your browser…
        </div>
      )}

      {!isExtracting && fileName && !error && (
        <div className="pdf-upload-success" role="status">
          <CheckCircle2 size={16} />
          <span>{fileName} extracted. Review the text before analysis.</span>
        </div>
      )}

      {error && (
        <div className="pdf-upload-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
