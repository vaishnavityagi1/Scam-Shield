import { createContext } from "react";
import type { AuthUser } from "../services/api";

export interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isDemoMode: boolean;
  isDemoSession: boolean;
  sessionRestoreError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);
