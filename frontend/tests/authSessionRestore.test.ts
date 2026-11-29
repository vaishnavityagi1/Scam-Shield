import { afterEach, describe, expect, it, vi } from "vitest";
import { isInvalidSessionError } from "../src/context/sessionRestore";
import { authAPI, ApiError } from "../src/services/api";

async function getMeError(status: number, body: unknown): Promise<unknown> {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      })
    )
  );

  try {
    await authAPI.getMe("test-session-token");
  } catch (error) {
    return error;
  }

  throw new Error("Expected session restoration to fail.");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("authentication session restoration", () => {
  it("clears a session only for an explicit invalid-token response", async () => {
    const error = await getMeError(401, {
      success: false,
      message: "Invalid or expired token",
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(isInvalidSessionError(error)).toBe(true);
  });

  it("preserves the session when MongoDB is unavailable", async () => {
    const error = await getMeError(503, {
      success: false,
      code: "DATABASE_UNAVAILABLE",
      message: "Database is temporarily unavailable.",
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(isInvalidSessionError(error)).toBe(false);
  });

  it("preserves the session for other server errors", async () => {
    const error = await getMeError(500, {
      success: false,
      message: "Internal server error",
    });

    expect(isInvalidSessionError(error)).toBe(false);
  });

  it("preserves the session for network errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))
    );

    let error: unknown;
    try {
      await authAPI.getMe("test-session-token");
    } catch (requestError) {
      error = requestError;
    }

    expect(isInvalidSessionError(error)).toBe(false);
  });
});
