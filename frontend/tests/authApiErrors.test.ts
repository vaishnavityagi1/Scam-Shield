
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiNetworkError, authAPI } from "../src/services/api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registration and login API errors", () => {
  it.each([
    ["registration", () => authAPI.register("Test User", "test@example.com", "test-password")],
    ["login", () => authAPI.login("test@example.com", "test-password")],
  ])("preserves the backend's HTTP error for %s", async (_operation, request) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: false,
            code: "DATABASE_UNAVAILABLE",
            message: "Database is temporarily unavailable. Please try again later.",
          }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    await expect(request()).rejects.toMatchObject({
      name: "ApiError",
      status: 503,
      code: "DATABASE_UNAVAILABLE",
      message: "Database is temporarily unavailable. Please try again later.",
    });
  });

  it("labels a request with no HTTP response as a connectivity or CORS problem", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(authAPI.register("Test User", "test@example.com", "test-password"))
      .rejects.toMatchObject({
        name: "ApiNetworkError",
        message:
          "No response from the ScamShield API. Check that the backend is running and CORS allows this site.",
      } satisfies Partial<ApiNetworkError>);
  });
});
