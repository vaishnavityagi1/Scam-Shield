import type { ScanHistoryRecord, ScanType } from "../services/scanHistory";

export const scanTypeLabels: Record<ScanType, string> = {
  message: "Message",
  url: "Website URL",
  email: "Email",
  phone: "Phone number",
  job: "Job offer",
  marketplace: "Marketplace listing",
};

export function getScanHistoryLabel(record: ScanHistoryRecord) {
  return record.isPdf ? "PDF offer letter" : scanTypeLabels[record.type];
}

export function formatScanDate(value: string, includeYear = false) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}
