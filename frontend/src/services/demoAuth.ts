import type { AuthUser } from "./api";

export const DEMO_AUTH_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_DEMO_AUTH === "true";

export const DEMO_ACCOUNT_CREDENTIALS = {
  name: "ScamShield Demo",
  email: "demo@scamshield.test",
  password: "ScamShieldDemo123!",
} as const;

const DEMO_SESSION_KEY = "scamshield_demo_session";

export interface DemoAccount {
  user: AuthUser;
  password: string;
}

export const DEFAULT_DEMO_ACCOUNT: DemoAccount = {
  user: {
    id: "demo-account",
    name: DEMO_ACCOUNT_CREDENTIALS.name,
    email: DEMO_ACCOUNT_CREDENTIALS.email,
  },
  password: DEMO_ACCOUNT_CREDENTIALS.password,
};

export function authenticateDemoAccount(
  accounts: DemoAccount[],
  email: string,
  password: string
): AuthUser | null {
  const account = accounts.find(
    (candidate) => candidate.user.email.toLowerCase() === email.trim().toLowerCase()
  );

  return account?.password === password ? account.user : null;
}

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.email === "string" &&
    (candidate.createdAt === undefined ||
      typeof candidate.createdAt === "string")
  );
}

export function readDemoSession(): AuthUser | null {
  const serialized = localStorage.getItem(DEMO_SESSION_KEY);

  if (!serialized) {
    return null;
  }

  let storedUser: unknown;

  try {
    storedUser = JSON.parse(serialized);
  } catch {
    localStorage.removeItem(DEMO_SESSION_KEY);
    return null;
  }

  if (!isAuthUser(storedUser)) {
    localStorage.removeItem(DEMO_SESSION_KEY);
    return null;
  }

  return storedUser;
}

export function saveDemoSession(user: AuthUser): void {
  const session: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    ...(user.createdAt ? { createdAt: user.createdAt } : {}),
  };

  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
}

export function clearDemoSession(): void {
  localStorage.removeItem(DEMO_SESSION_KEY);
}
