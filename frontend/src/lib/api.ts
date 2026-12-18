import axios, { type InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "../store/useAuthStore";
import { clearAllLocalState } from "./state";
import { isOnline } from "./connectivity";
import { getStoredRefreshToken, setStoredRefreshToken } from "./refreshTokenStorage";

//_retry doesn't exist in InternalAxiosRequestConfig, so we need to extend it
interface CustomAxiosRequest extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  // Fallback to production live API when running inside packaged Electron (file:) or PROD if env points to localhost
  const isFileProtocol = typeof window !== "undefined" && window.location?.protocol === "file:";
  if (import.meta.env.PROD || isFileProtocol) {
    if (!envUrl || envUrl.includes("localhost")) {
      return "https://api.notesify.in/api";
    }
  }
  return envUrl || "https://api.notesify.in/api";
};

export const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

let refreshPromise: Promise<string> | null = null;
const SESSION_REFRESH_TIMEOUT_MS = 5000;

const createOfflineError = () => {
  const error = new Error("You're offline. Session refresh will retry when you reconnect.") as Error & {
    isOffline?: boolean;
  };
  error.isOffline = true;
  return error;
};

export const requestSessionRefresh = async (): Promise<string> => {
  // Never hit the network for session tokens while offline.
  if (!isOnline()) {
    throw createOfflineError();
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const storedRefreshToken = await getStoredRefreshToken();
        if (!isOnline()) {
          throw createOfflineError();
        }

        const config: any = { withCredentials: true, headers: {} };
        if (storedRefreshToken) {
          config.headers["X-Refresh-Token"] = storedRefreshToken;
        }

        const res = await axios.post(
          `${API_BASE_URL}/users/refresh`,
          {},
          { ...config, timeout: SESSION_REFRESH_TIMEOUT_MS }
        );

        const { user, accessToken, refreshToken } = res.data;
        // If a new refresh token is issued and we're on desktop/mobile, save it securely
        if (refreshToken) {
          await setStoredRefreshToken(refreshToken);
        }
        useAuthStore.getState().setAuth(user, accessToken);
        return accessToken;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
};

const isAuthRoute = (url = "") =>
  url.includes("/users/login") ||
  url.includes("/users/desktop/login") ||
  url.includes("/users/register") ||
  url.includes("/users/verify-email") ||
  url.includes("/users/verify-otp") ||
  url.includes("/users/resend-verification") ||
  url.includes("/users/refresh") ||
  url.includes("/users/forgot-password") ||
  url.includes("/users/reset-password") ||
  url.includes("/users/google") ||
  url.includes("/users/exchange-code") ||
  url.includes("/users/showcase") ||
  url.includes("/public/");

export const safeNavigateToLogin = () => {
  if (isPublicPage()) return;
  import("sonner").then(({ toast }) => {
    toast.error("Session expired. Please log in again.", { id: "session-expired" });
  });
  if (window.location.protocol === "file:" || window.location.hash.startsWith("#")) {
    window.location.hash = "#/login";
  } else {
    window.location.href = "/login";
  }
};

const isPublicPage = () => {
  const hash = window.location.hash.replace(/^#/, "").split("?")[0] || "";
  const path = window.location.pathname;

  const publicRoutes = [
    "/login",
    "/signup",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/oauth-success",
  ];

  const matchesRoute = (route: string) =>
    publicRoutes.includes(route) ||
    route.startsWith("/reset-password") ||
    route.startsWith("/shared/");

  return matchesRoute(hash) || matchesRoute(path);
};

const createAuthError = (config: InternalAxiosRequestConfig) => {
  const error = new Error("Session expired. Please log in again.") as Error & {
    config: InternalAxiosRequestConfig;
    response: {
      status: number;
      data: { message: string };
    };
  };

  error.config = config;
  error.response = {
    status: 401,
    data: { message: "Session expired. Please log in again." },
  };

  return error;
};

// Request interceptor
api.interceptors.request.use(async (config) => {
  let token = useAuthStore.getState().accessToken;

  if (!token && !isAuthRoute(config.url)) {
    if (!isOnline()) {
      throw createOfflineError();
    }

    try {
      token = await requestSessionRefresh();
    } catch (refreshErr) {
      const status = (refreshErr as { response?: { status?: number } })?.response?.status;

      // Only an explicit auth rejection means the session is invalid. Keep
      // local data and the sync queue intact during offline/server failures.
      if ([401, 403].includes(status ?? 0)) {
        clearAllLocalState({ clearLocalDatabase: false });
        safeNavigateToLogin();
        throw createAuthError(config);
      }

      throw refreshErr;
    }
  }

  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  } else if (!isAuthRoute(config.url)) {
    clearAllLocalState({ clearLocalDatabase: false });
    safeNavigateToLogin();
    throw createAuthError(config);
  }

  return config;
});

//response interceptors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as CustomAxiosRequest;
    //If we get a 401 and haven't tried to refresh yet
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes("/users/refresh")) {
      originalRequest._retry = true;

      try {
        const newToken = await requestSessionRefresh();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      } catch (refreshErr) {
        const status = (refreshErr as { response?: { status?: number } })?.response?.status;

        // Network errors and 5xx responses are recoverable. Do not log the
        // user out or delete offline data unless refresh was rejected as auth.
        if ([401, 403].includes(status ?? 0)) {
          clearAllLocalState({ clearLocalDatabase: false });
          safeNavigateToLogin();
        }
        return Promise.reject(refreshErr);
      }
    }
    // Handle global network/connection errors
    if (!error.response) {
      // Session refresh was intentionally skipped because we're offline.
      if ((error as { isOffline?: boolean }).isOffline) {
        return Promise.reject(error);
      }

      // 1. Client can't reach the Server (Offline, DNS failure, local firewall, server down)
      const isOffline = !isOnline();
      const message = isOffline 
        ? "You're offline. Please check your internet connection." 
        : "Unable to reach the server. Please check your connection.";
      
      import("sonner").then(({ toast }) => {
        toast.error("Network Error", {
          id: "network-error", 
          description: message,
          duration: Infinity, 
        });
      });
    } else {
      // 2. Server reached, but reported a connection failure (e.g. Server can't reach DB)
      const data = error.response.data;
      if (data && typeof data === "object" && "message" in data && typeof data.message === "string") {
        if (data.message.includes("ENOTFOUND") || data.message.includes("ECONNREFUSED")) {
          import("sonner").then(({ toast }) => {
            toast.error("Database Error", {
              description: "The backend is having trouble connecting to the database. Please check your connection.",
              duration: 10000,
            });
          });
        }
      }
    }

    return Promise.reject(error);
  },
);

// Clear the network error toast when we come back online
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    import("sonner").then(({ toast }) => {
      toast.dismiss("network-error");
      toast.success("Back online", { duration: 3000 });
    });
  });
}

export default api;
