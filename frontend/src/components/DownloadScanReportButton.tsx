import { useState } from "react";
import { Download } from "lucide-react";
import { downloadScanReport } from "../services/scanReport";
import type { ScanReportData } from "../services/scanReport";

export default function DownloadScanReportButton({
  report,
}: {
  report: ScanReportData;
}) {
  const [error, setError] = useState("");

  const handleDownload = () => {
    setError("");

    try {
      downloadScanReport(report);
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "The PDF report could not be generated."
      );
    }
  };

  return (
    <div className="scan-report-download">
      <button
        type="button"
        className="scan-report-download-button"
        onClick={handleDownload}
      >
        <Download size={16} />
        Download PDF report
      </button>
      {error && (
        <p className="scan-report-download-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
