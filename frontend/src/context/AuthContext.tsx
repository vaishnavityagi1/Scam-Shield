import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";
import { authAPI } from "../services/api";
import type { AuthUser } from "../services/api";
import {
  authenticateDemoAccount,
  clearDemoSession,
  DEFAULT_DEMO_ACCOUNT,
  DEMO_AUTH_ENABLED,
  readDemoSession,
  saveDemoSession,
} from "../services/demoAuth";
import type { DemoAccount } from "../services/demoAuth";
import { AuthContext } from "./auth-context";
import { isInvalidSessionError } from "./sessionRestore";

const TOKEN_KEY = "scamshield_token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    DEMO_AUTH_ENABLED ? null : localStorage.getItem(TOKEN_KEY)
  );
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([
    DEFAULT_DEMO_ACCOUNT,
  ]);
  const [loading, setLoading] = useState(true);
  const [sessionRestoreError, setSessionRestoreError] = useState<string | null>(
    null
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    clearDemoSession();
    setToken(null);
    setUser(null);
    setIsDemoSession(false);
    setSessionRestoreError(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (DEMO_AUTH_ENABLED) {
        try {
          const demoUser = readDemoSession();

          if (active) {
            setUser(demoUser);
            setIsDemoSession(Boolean(demoUser));
            setSessionRestoreError(null);
          }
        } catch {
          if (active) {
            setSessionRestoreError(
              "Your saved sign-in could not be restored. Please sign in again."
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }

        return;
      }

      if (!token) {
        setSessionRestoreError(null);
        setLoading(false);
        return;
      }

      try {
        const response = await authAPI.getMe(token);

        if (active) {
          setUser(response.user);
          setIsDemoSession(false);
          setSessionRestoreError(null);
        }
      } catch (error) {
        if (active) {
          if (isInvalidSessionError(error)) {
            clearSession();
          } else {
            setSessionRestoreError(
              "Your saved sign-in could not be verified right now. It has been kept; try again when the service is available."
            );
          }
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = async (email: string, password: string) => {
    if (DEMO_AUTH_ENABLED) {
      const demoUser = authenticateDemoAccount(demoAccounts, email, password);

      if (!demoUser) {
        throw new Error(
          "Email or password is incorrect. Check your credentials and try again."
        );
      }

      saveDemoSession(demoUser);
      setToken(null);
      setUser(demoUser);
      setIsDemoSession(true);
      setSessionRestoreError(null);
      return;
    }

    const response = await authAPI.login(email, password);

    if (!response.token || !response.user) {
      throw new Error("Invalid login response from server.");
    }

    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    setIsDemoSession(false);
    setSessionRestoreError(null);
  };

  const register = async (
    name: string,
    email: string,
    password: string
  ) => {
    if (DEMO_AUTH_ENABLED) {
      const normalizedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (normalizedName.length < 2) {
        throw new Error("Please enter a valid name.");
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error("Please enter a valid email address.");
      }

      if (password.length < 8) {
        throw new Error("Password must contain at least 8 characters.");
      }

      if (
        demoAccounts.some(
          (account) => account.user.email.toLowerCase() === normalizedEmail
        )
      ) {
        throw new Error("An account with this email already exists. Try signing in instead.");
      }

      const demoUser: AuthUser = {
        id: `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: normalizedName,
        email: normalizedEmail,
        createdAt: new Date().toISOString(),
      };

      saveDemoSession(demoUser);
      setDemoAccounts((accounts) => [...accounts, { user: demoUser, password }]);
      setToken(null);
      setUser(demoUser);
      setIsDemoSession(true);
      setSessionRestoreError(null);
      return;
    }

    const response = await authAPI.register(name, email, password);

    if (!response.token || !response.user) {
      throw new Error("Invalid registration response from server.");
    }

    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    setIsDemoSession(false);
    setSessionRestoreError(null);
  };

  const logout = () => {
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isDemoMode: DEMO_AUTH_ENABLED,
        isDemoSession,
        sessionRestoreError,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}