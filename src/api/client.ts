import axios, { AxiosError } from "axios";
import { mockAdapter } from "./mock";

export const baseURL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/$/,
  "",
);
export const publicClient = axios.create({ baseURL, timeout: 40000 });
export const client = axios.create({ baseURL, timeout: 40000 });

// Demo data must be explicitly enabled; missing configuration must never fake delivery.
const useMock = import.meta.env.VITE_USE_MOCK === "true";

if (useMock) {
  publicClient.defaults.adapter = mockAdapter;
  client.defaults.adapter = mockAdapter;
}

const STORAGE_TOKEN_KEY = "mailflow_auth_tokens_v1";

function loadStoredTokens(): { access: string; refresh: string } {
  if (typeof window === "undefined" || !window.localStorage) {
    return { access: "", refresh: "" };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.access === "string" &&
        typeof parsed.refresh === "string"
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore parsing failure
  }
  return { access: "", refresh: "" };
}

const initialTokens = loadStoredTokens();
let access = initialTokens.access;
let refresh = initialTokens.refresh;
let refreshFlight: Promise<string> | null = null;
let epoch = 0;
let workspace = "mine";
export function selectWorkspace(value: string) {
  workspace = value;
}
const listeners = new Set<() => void>();
export const session = {
  get: () => access,
  set: (tokens: { access: string; refresh: string }) => {
    epoch++;
    workspace = "mine";
    access = tokens.access;
    refresh = tokens.refresh;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(STORAGE_TOKEN_KEY, JSON.stringify(tokens));
      }
    } catch {
      // ignore
    }
    listeners.forEach((fn) => fn());
  },
  clear: () => {
    epoch++;
    workspace = "mine";
    access = "";
    refresh = "";
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_TOKEN_KEY);
        window.localStorage.removeItem("mailflow_auth_user_v1");
      }
    } catch {
      // ignore
    }
    listeners.forEach((fn) => fn());
  },
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};
client.interceptors.request.use((config) => {
  if (
    config.url?.startsWith("/api/email/") &&
    config.params?.workspace === undefined
  ) {
    config.params = { ...config.params, workspace };
  }
  if (access) config.headers.Authorization = `Bearer ${access}`;
  return config;
});
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      (NonNullable<typeof error.config> & { _retried?: boolean }) | undefined;
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retried ||
      !refresh
    ) {
      if (error.response?.status === 401) session.clear();
      return Promise.reject(error);
    }
    original._retried = true;
    const generation = epoch;
    try {
      if (!refreshFlight)
        refreshFlight = publicClient
          .post<{ access: string }>("/api/auth/token/refresh/", { refresh })
          .then(({ data }) => {
            if (epoch !== generation) throw new Error("Session changed");
            access = data.access;
            return access;
          })
          .finally(() => {
            refreshFlight = null;
          });
      const token = await refreshFlight;
      original.headers.Authorization = `Bearer ${token}`;
      return client.request(original);
    } catch (refreshError) {
      if (epoch === generation) session.clear();
      return Promise.reject(refreshError);
    }
  },
);

export { normalizeError } from "./errors";
