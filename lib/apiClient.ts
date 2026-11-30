import axios from "axios";

import {
  clearSessionAccessToken,
  getSessionAccessToken,
  setSessionAccessToken,
} from "./sessionToken";

export const BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (() => {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured.");
  })();

export const ADMIN_REFRESH_ENDPOINT = "/auth/admin/refresh-token";

const AUTH_ENDPOINTS = [
  "/auth/login",
  "/auth/admin/login",
  "/auth/logout",
  "/auth/refresh-token",
  ADMIN_REFRESH_ENDPOINT,
  "/auth/forgot-password",
  "/auth/verify-password-otp",
  "/auth/resend-password-otp",
  "/auth/resend-verification",
  "/auth/reset-password",
];

const isAuthEndpoint = (url?: string) =>
  AUTH_ENDPOINTS.some((endpoint) => url?.includes(endpoint));

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

type RefreshTokenResponse = {
  success: boolean;
  message: string;
  data: {
    accessToken: string;
    expiresIn?: string;
  };
  timestamp: string;
};

// The access token lives only in memory, so every hard refresh starts without
// one and restores it from the HTTP-only refresh cookie. Session bootstrap,
// the 401 retry path and explicit refreshes share one in-flight request, and
// it carries no body (a literal JSON "null" body is rejected by the API).
// The admin endpoint only issues tokens for Admin refresh sessions.
let refreshInFlight: Promise<RefreshTokenResponse["data"]> | null = null;

export const refreshAdminSession = (): Promise<RefreshTokenResponse["data"]> => {
  refreshInFlight ??= apiClient
    .post<RefreshTokenResponse>(ADMIN_REFRESH_ENDPOINT)
    .then((response) => {
      setSessionAccessToken(response.data.data.accessToken);
      return response.data.data;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
};

apiClient.interceptors.request.use(async (config) => {
  if (typeof window === "undefined") return config;
  if (isAuthEndpoint(config.url ?? "")) return config;

  if (!getSessionAccessToken() && refreshInFlight) {
    // A page rendered while the session is being restored waits for it
    // instead of sending an unauthenticated request.
    await refreshInFlight.catch(() => undefined);
  }

  const accessToken = getSessionAccessToken();
  if (!accessToken) return config;
  config.headers = config.headers ?? {};
  if (!("Authorization" in config.headers)) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

const forceSessionLogout = () => {
  if (typeof window === "undefined") return;
  clearSessionAccessToken();
  if (window.location.pathname !== "/signin") {
    // This runs inside a module-level axios interceptor, outside React, so no
    // Next.js router is available. A full document navigation is intentional:
    // it discards in-memory authenticated Redux state after a forced logout.
    // replace() keeps the rejected protected page out of browser history.
    window.location.replace("/signin");
  }
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as
      | (typeof error.config & { _retry?: boolean })
      | undefined;
    const errorCode = error.response?.data?.errorCode;

    if (errorCode === "EMAIL_BLOCKED") {
      forceSessionLogout();
      return Promise.reject(error);
    }

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    if (typeof window === "undefined") {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { accessToken } = await refreshAdminSession();

      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;

      return apiClient(originalRequest);
    } catch (refreshError) {
      forceSessionLogout();
      return Promise.reject(refreshError);
    }
  },
);
