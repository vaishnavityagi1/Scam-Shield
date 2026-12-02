
import type { ScanHistoryRecord, ScanType } from "./scanHistory";

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const productionApiFallback =
  "https://vaishnavityagi1-scamshield-api.onrender.com/api";
const configuredApiBase = configuredApiUrl
  ? (/^https?:\/\//i.test(configuredApiUrl)
      ? configuredApiUrl
      : `https://${configuredApiUrl}`)
  : (import.meta.env.DEV
      ? "http://localhost:5000/api"
      : productionApiFallback);
const normalizedApiBase = configuredApiBase.replace(/\/+$/, "");
const API_URL = normalizedApiBase && /\/api$/i.test(normalizedApiBase)
  ? normalizedApiBase
  : normalizedApiBase
    ? `${normalizedApiBase}/api`
    : "";
const API_CONFIGURATION_ERROR = (() => {
  if (!API_URL) return "VITE_API_URL must be configured for this deployment.";
  if (import.meta.env.DEV) return "";

  try {
    const apiUrl = new URL(API_URL);
    if (apiUrl.protocol !== "https:") {
      return "VITE_API_URL must use HTTPS in production. Set it to your Render backend URL and redeploy the frontend.";
    }
    if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(apiUrl.hostname)) {
      return "VITE_API_URL points to localhost, which visitors cannot reach. Set it to the public Render backend URL and redeploy the frontend.";
    }
  } catch {
    return "VITE_API_URL is not a valid URL. Set it to the public Render backend URL and redeploy the frontend.";
  }

  return "";
})();
export const MAX_SCAN_TEXT_LENGTH = 50_000;

export interface AuthUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  createdAt?: string;
}

interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  user?: AuthUser;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export class ApiNetworkError extends Error {
  constructor() {
    super(
      "No response from the ScamShield API. Check that the backend is running and CORS allows this site."
    );
    this.name = "ApiNetworkError";
  }
}

export interface ScanRecord extends ScanHistoryRecord {
  signals: string[];
  explanation: string;
  recommendations: string[];
  fileName?: string;
  originalContent?: string;
}

export interface ScanAnalysisInput {
  type: ScanType;
  text: string;
  fileName?: string;
  saveOriginalContent?: boolean;
}

export interface ScanHistoryQuery {
  page: number;
  limit: number;
  q?: string;
  type?: ScanType;
  risk?: "low" | "medium" | "high";
}

export interface ScanHistoryPage {
  records: ScanRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ScanSummary {
  totalScans: number;
  highRisk: number;
  lastSevenDays: number;
  pdfScans: number;
  averageScore: number | null;
  riskDistribution: {
    low: number;
    medium: number;
    high: number;
  };
  activityByDay: {
    date: string;
    count: number;
  }[];
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  if (API_CONFIGURATION_ERROR) {
    throw new Error(API_CONFIGURATION_ERROR);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (options.signal?.aborted || !(error instanceof TypeError)) {
      throw error;
    }

    throw new ApiNetworkError();
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorData = data as { message?: unknown; code?: unknown } | null;
    const message =
      typeof errorData?.message === "string"
        ? errorData.message
        : `Request failed (${response.status})`;
    const code =
      typeof errorData?.code === "string" ? errorData.code : undefined;

    throw new ApiError(message, response.status, code);
  }

  return data as T;
}

export const authAPI = {
  register(name: string, email: string, password: string) {
    return request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  },

  login(email: string, password: string) {
    return request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  getMe(token: string) {
    return request<{ success: boolean; user: AuthUser }>(
      "/auth/me",
      { method: "GET" },
      token
    );
  },
};

export const scanAPI = {
  analyze(
    token: string,
    input: ScanAnalysisInput,
    signal?: AbortSignal
  ) {
    return request<{ success: boolean; scan: ScanRecord }>(
      "/scans",
      {
        method: "POST",
        body: JSON.stringify(input),
        signal,
      },
      token
    );
  },

  getHistory(
    token: string,
    query: ScanHistoryQuery,
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams({
      page: String(query.page),
      limit: String(query.limit),
    });

    if (query.q) params.set("q", query.q);
    if (query.type) params.set("type", query.type);
    if (query.risk) params.set("risk", query.risk);

    return request<{ success: boolean } & ScanHistoryPage>(
      `/scans?${params.toString()}`,
      { method: "GET", signal },
      token
    );
  },

  getSummary(token: string, signal?: AbortSignal) {
    return request<{ success: boolean; summary: ScanSummary }>(
      "/scans/summary",
      { method: "GET", signal },
      token
    );
  },

  getScan(token: string, id: string, signal?: AbortSignal) {
    return request<{ success: boolean; scan: ScanRecord }>(
      `/scans/${encodeURIComponent(id)}`,
      { method: "GET", signal },
      token
    );
  },

  deleteScan(token: string, id: string) {
    return request<{ success: boolean; message: string }>(
      `/scans/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      token
    );
  },
};
