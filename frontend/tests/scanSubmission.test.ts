import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, scanAPI } from "../src/services/api";
import { analyzeLocalScan } from "../src/services/scanAnalysis";
import type { ScanHistoryRecord, ScanType } from "../src/services/scanHistory";
import {
  submitScan,
  type ScanSubmissionDependencies,
} from "../src/services/scanSubmission";

const scanInputs: Record<ScanType, string> = {
  message: "Urgent: verify your account with this OTP.",
  url: "http://bit.ly/claim",
  email: "Dear customer, verify your identity immediately.",
  phone: "+91 98765 43210",
  job: "Pay a registration fee within 30 minutes to secure this job.",
  marketplace:
    "Urgent buyer wants to scan a QR code to receive money; pay first outside the platform.",
};

const createdAt = "2026-11-22T00:00:00.000Z";

function createDependencies(
  request: ScanSubmissionDependencies["request"] = scanAPI.analyze
) {
  const calls = {
    api: 0,
    local: [] as Array<{ type: ScanType; text: string }>,
    history: [] as ScanHistoryRecord[],
  };
  const dependencies: ScanSubmissionDependencies = {
    request: async (token, input, signal) => {
      calls.api += 1;
      return request(token, input, signal);
    },
    analyzeLocal: (type, text) => {
      calls.local.push({ type, text });
      return analyzeLocalScan(type, text);
    },
    saveLocalHistory: (record) => {
      calls.history.push(record);
      return calls.history;
    },
    now: () => new Date(createdAt),
    createId: (timestamp) => `local-${timestamp}`,
  };

  return { calls, dependencies };
}

describe("scan submission fallback", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(Object.keys(scanInputs) as ScanType[])(
    "falls back to local analysis and saves one history record for %s on 503",
    async (type) => {
      const { calls, dependencies } = createDependencies(async () => {
        throw new ApiError("Unavailable", 503, "DATABASE_UNAVAILABLE");
      });
      const text = scanInputs[type];

      const result = await submitScan(
        "test-token",
        { type, text },
        new AbortController().signal,
        dependencies
      );

      expect(result.source).toBe("local-fallback");
      expect(result.historySaved).toBe(true);
      expect(result.analysis.score).toBeGreaterThanOrEqual(0);
      expect(result.analysis.score).toBeLessThanOrEqual(100);
      expect(calls.api).toBe(1);
      expect(calls.local).toEqual([{ type, text }]);
      expect(calls.history).toHaveLength(1);
      expect(calls.history[0]).toMatchObject({
        type,
        createdAt,
        isPdf: false,
      });
    }
  );

  it("falls back when fetch fails with a network error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new TypeError("network failure")
    );
    const { calls, dependencies } = createDependencies();

    const result = await submitScan(
      "test-token",
      { type: "message", text: scanInputs.message },
      new AbortController().signal,
      dependencies
    );

    expect(result.source).toBe("local-fallback");
    expect(calls.api).toBe(1);
    expect(calls.local).toHaveLength(1);
    expect(calls.history).toHaveLength(1);
  });

  it.each([400, 401, 403, 422])(
    "does not fall back for HTTP %s",
    async (status) => {
      const error = new ApiError("Request rejected", status);
      const { calls, dependencies } = createDependencies(async () => {
        throw error;
      });

      await expect(
        submitScan(
          "test-token",
          { type: "message", text: scanInputs.message },
          new AbortController().signal,
          dependencies
        )
      ).rejects.toBe(error);

      expect(calls.local).toHaveLength(0);
      expect(calls.history).toHaveLength(0);
    }
  );

  it("does not fall back for unrelated errors", async () => {
    const error = new Error("Unexpected failure");
    const { calls, dependencies } = createDependencies(async () => {
      throw error;
    });

    await expect(
      submitScan(
        "test-token",
        { type: "message", text: scanInputs.message },
        new AbortController().signal,
        dependencies
      )
    ).rejects.toBe(error);

    expect(calls.local).toHaveLength(0);
    expect(calls.history).toHaveLength(0);
  });

  it("does not fall back or save local history after an API success", async () => {
    const { calls, dependencies } = createDependencies(async () => ({
      success: true,
      scan: {
        id: "account-scan",
        type: "message",
        score: 25,
        level: "Low",
        signals: ["Payment or money-related request"],
        signalCount: 1,
        explanation: "Verify the sender.",
        recommendations: ["Check with the sender.", "Use an official channel."],
        isPdf: false,
        createdAt,
      },
    }));

    const result = await submitScan(
      "test-token",
      { type: "message", text: scanInputs.message },
      new AbortController().signal,
      dependencies
    );

    expect(result.source).toBe("account");
    expect(result.analysis.recommendation).toBe(
      "Check with the sender. Use an official channel."
    );
    expect(calls.local).toHaveLength(0);
    expect(calls.history).toHaveLength(0);
  });

  it("preserves local-only scanning for users without a token", async () => {
    const { calls, dependencies } = createDependencies(async () => {
      throw new Error("The API should not be called");
    });

    const result = await submitScan(
      null,
      { type: "phone", text: scanInputs.phone },
      new AbortController().signal,
      dependencies
    );

    expect(result.source).toBe("local");
    expect(calls.api).toBe(0);
    expect(calls.local).toEqual([
      { type: "phone", text: scanInputs.phone },
    ]);
    expect(calls.history).toHaveLength(1);
  });
});
