import type { RiskLevel } from "../utils/risk";
import { riskBands } from "../utils/risk";

export type ScanType =
  | "message"
  | "url"
  | "email"
  | "phone"
  | "job"
  | "marketplace";

export interface ScanHistoryRecord {
  id: string;
  type: ScanType;
  score: number;
  level: RiskLevel;
  signalCount: number;
  isPdf: boolean;
  createdAt: string;
  signals?: string[];
  explanation?: string;
  recommendations?: string[];
  fileName?: string;
}

export const SCAN_HISTORY_UPDATED_EVENT = "scamshield:history-updated";

const STORAGE_KEY = "scamshield_scan_history_v1";
const MAX_HISTORY_ITEMS = 100;
const scanTypes: ScanType[] = [
  "message",
  "url",
  "email",
  "phone",
  "job",
  "marketplace",
];

function isScanHistoryRecord(value: unknown): value is ScanHistoryRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    scanTypes.includes(record.type as ScanType) &&
    typeof record.score === "number" &&
    record.score >= 0 &&
    record.score <= 100 &&
    riskBands.some((band) => band.level === record.level) &&
    typeof record.signalCount === "number" &&
    Number.isInteger(record.signalCount) &&
    typeof record.isPdf === "boolean" &&
    typeof record.createdAt === "string" &&
    !Number.isNaN(Date.parse(record.createdAt)) &&
    (record.signals === undefined ||
      (Array.isArray(record.signals) &&
        record.signals.every((signal) => typeof signal === "string"))) &&
    (record.explanation === undefined ||
      typeof record.explanation === "string") &&
    (record.recommendations === undefined ||
      (Array.isArray(record.recommendations) &&
        record.recommendations.every(
          (recommendation) => typeof recommendation === "string"
        ))) &&
    (record.fileName === undefined || typeof record.fileName === "string")
  );
}

export function readScanHistory(): ScanHistoryRecord[] {
  const storedHistory = localStorage.getItem(STORAGE_KEY);

  if (!storedHistory) {
    return [];
  }

  const parsedHistory: unknown = JSON.parse(storedHistory);

  if (
    !Array.isArray(parsedHistory) ||
    !parsedHistory.every(isScanHistoryRecord)
  ) {
    throw new Error("Saved scan history has an invalid format.");
  }

  return parsedHistory;
}

export function addScanHistoryRecord(
  record: ScanHistoryRecord
): ScanHistoryRecord[] {
  const updatedHistory = [
    record,
    ...readScanHistory().filter((item) => item.id !== record.id),
  ].slice(0, MAX_HISTORY_ITEMS);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
  window.dispatchEvent(new Event(SCAN_HISTORY_UPDATED_EVENT));

  return updatedHistory;
}

export function removeScanHistoryRecord(id: string): ScanHistoryRecord[] {
  const updatedHistory = readScanHistory().filter((record) => record.id !== id);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedHistory));
  window.dispatchEvent(new Event(SCAN_HISTORY_UPDATED_EVENT));

  return updatedHistory;
}
