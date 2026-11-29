import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";
import { authAPI } from "../services/api";
import type { AuthUser } from "../services/api";
import { AuthContext } from "./auth-context";
import { isInvalidSessionError } from "./sessionRestore";

const TOKEN_KEY = "scamshield_token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_KEY)
  );
  const [loading, setLoading] = useState(true);
  const [sessionRestoreError, setSessionRestoreError] = useState<string | null>(
    null
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setSessionRestoreError(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!token) {
        setSessionRestoreError(null);
        setLoading(false);
        return;
      }

      try {
        const response = await authAPI.getMe(token);

        if (active) {
          setUser(response.user);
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
    const response = await authAPI.login(email, password);

    if (!response.token || !response.user) {
      throw new Error("Invalid login response from server.");
    }

    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    setSessionRestoreError(null);
  };

  const register = async (
    name: string,
    email: string,
    password: string
  ) => {
    const response = await authAPI.register(name, email, password);

    if (!response.token || !response.user) {
      throw new Error("Invalid registration response from server.");
    }

    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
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