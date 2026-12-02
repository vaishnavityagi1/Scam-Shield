import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authenticateDemoAccount,
  DEFAULT_DEMO_ACCOUNT,
  readDemoSession,
  saveDemoSession,
} from "../src/services/demoAuth";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("local demo authentication", () => {
  it("authenticates the labelled demo account without case-sensitive email matching", () => {
    expect(
      authenticateDemoAccount(
        [DEFAULT_DEMO_ACCOUNT],
        "DEMO@SCAMSHIELD.TEST",
        DEFAULT_DEMO_ACCOUNT.password
      )
    ).toEqual(DEFAULT_DEMO_ACCOUNT.user);
  });

  it("rejects an incorrect demo password", () => {
    expect(
      authenticateDemoAccount(
        [DEFAULT_DEMO_ACCOUNT],
        DEFAULT_DEMO_ACCOUNT.user.email,
        "incorrect-password"
      )
    ).toBeNull();
  });

  it("persists only the demo session profile, never a password", () => {
    const storedValues = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    });

    saveDemoSession(DEFAULT_DEMO_ACCOUNT.user);

    const serialized = [...storedValues.values()][0];
    expect(serialized).not.toContain("password");
    expect(serialized).not.toContain(DEFAULT_DEMO_ACCOUNT.password);
    expect(readDemoSession()).toEqual(DEFAULT_DEMO_ACCOUNT.user);
  });
});
