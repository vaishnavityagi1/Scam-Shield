
import { ApiError, ApiNetworkError, scanAPI } from "./api";
import type { ScanAnalysisInput } from "./api";
import { addScanHistoryRecord } from "./scanHistory";
import { analyzeLocalScan } from "./scanAnalysis";
import type { ScanResult } from "./scanAnalysis";

export type ScanSource = "account" | "local" | "local-fallback";

export interface ScanSubmissionResult {
  analysis: ScanResult;
  createdAt: string;
  source: ScanSource;
  historySaved?: boolean;
}

export interface ScanSubmissionDependencies {
  request: typeof scanAPI.analyze;
  analyzeLocal: typeof analyzeLocalScan;
  saveLocalHistory: typeof addScanHistoryRecord;
  now: () => Date;
  createId: (timestamp: number) => string;
}

const defaultDependencies: ScanSubmissionDependencies = {
  request: scanAPI.analyze,
  analyzeLocal: analyzeLocalScan,
  saveLocalHistory: addScanHistoryRecord,
  now: () => new Date(),
  createId: (timestamp) =>
    `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
};

function isRecoverableScanError(error: unknown): boolean {
  return (
    error instanceof ApiNetworkError ||
    (error instanceof ApiError && error.status === 503)
  );
}

export async function submitScan(
  token: string | null | undefined,
  input: ScanAnalysisInput,
  signal: AbortSignal,
  dependencies: Partial<ScanSubmissionDependencies> = {}
): Promise<ScanSubmissionResult> {
  const resolvedDependencies = { ...defaultDependencies, ...dependencies };

  const runLocally = (source: "local" | "local-fallback") => {
    const analysis = resolvedDependencies.analyzeLocal(input.type, input.text);
    const timestamp = resolvedDependencies.now();
    const createdAt = timestamp.toISOString();
    let historySaved = true;

    try {
      resolvedDependencies.saveLocalHistory({
        id: resolvedDependencies.createId(timestamp.getTime()),
        type: input.type,
        score: analysis.score,
        level: analysis.level,
        signalCount: analysis.signals.length,
        isPdf: Boolean(input.fileName),
        createdAt,
        signals: analysis.signals,
        explanation: analysis.explanation,
        recommendations: [analysis.recommendation],
        ...(input.fileName ? { fileName: input.fileName } : {}),
      });
    } catch {
      historySaved = false;
    }

    return { analysis, createdAt, source, historySaved };
  };

  if (!token) {
    return runLocally("local");
  }

  let response: Awaited<ReturnType<typeof scanAPI.analyze>>;

  try {
    response = await resolvedDependencies.request(token, input, signal);
  } catch (error) {
    if (signal.aborted || !isRecoverableScanError(error)) {
      throw error;
    }

    return runLocally("local-fallback");
  }

  return {
    source: "account",
    createdAt: response.scan.createdAt,
    analysis: {
      score: response.scan.score,
      level: response.scan.level,
      signals: response.scan.signals,
      explanation: response.scan.explanation,
      recommendation: response.scan.recommendations.join(" "),
    },
  };
}
