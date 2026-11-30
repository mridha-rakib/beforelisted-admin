// Regression coverage for browser-QA defects D-04 (session lost on hard
// refresh) and D-07 (non-admin sign-in admitted to the Admin portal).
import { configureStore } from "@reduxjs/toolkit";
import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { apiClient } from "../../lib/apiClient";
import { getSessionAccessToken, setSessionAccessToken } from "../../lib/sessionToken";
import authReducer, {
  ADMIN_ACCESS_DENIED_MESSAGE,
  bootstrapAdminSession,
  login,
} from "../../store/auth/authSlice";

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  setSessionAccessToken(null);
});

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data: unknown };

function fakeApi(handler: Handler) {
  const calls: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    calls.push(config);
    await new Promise(resolve => setTimeout(resolve, 5));
    const { status, data } = handler(config);
    const response = { status, data, headers: {}, config, statusText: "" };
    if (status >= 400) {
      return Promise.reject(Object.assign(new Error(`Synthetic ${status}`), { config, response, isAxiosError: true }));
    }
    return response;
  };
  apiClient.defaults.adapter = adapter;
  return calls;
}

const newStore = () => configureStore({ reducer: { auth: authReducer } });
const profile = (role: string) => ({ success: true, message: "", timestamp: "", data: { _id: "u1", email: `${role.toLowerCase()}@example.invalid`, role } });

describe("D-04 admin session restore after a hard refresh", () => {
  it("restores the session with a single body-less admin refresh shared by bootstrap and page requests", async () => {
    const calls = fakeApi((config) => {
      if (config.url === "/auth/admin/refresh-token") return { status: 200, data: { data: { accessToken: "synthetic-restored" } } };
      if (config.url === "/user/profile") return { status: 200, data: profile("Admin") };
      const auth = String(config.headers?.Authorization ?? "");
      return auth === "Bearer synthetic-restored"
        ? { status: 200, data: { rows: [] } }
        : { status: 401, data: { errorCode: "AUTH_TOKEN_NOT_FOUND" } };
    });

    const store = newStore();
    // A page mounted after reload requests data while bootstrap is running.
    const bootstrap = store.dispatch(bootstrapAdminSession());
    const pageRequest = apiClient.get("/renter/admin/renters?page=1&limit=10");
    const [boot, page] = await Promise.all([bootstrap, pageRequest]);

    expect(boot.type).toBe(bootstrapAdminSession.fulfilled.type);
    expect(page.status).toBe(200);
    expect(store.getState().auth.user?.role).toBe("Admin");
    expect(getSessionAccessToken()).toBe("synthetic-restored");

    const refreshes = calls.filter(c => c.url?.includes("refresh-token"));
    expect(refreshes).toHaveLength(1);
    expect(refreshes[0].url).toBe("/auth/admin/refresh-token");
    // No literal JSON "null" body (the API answers that with 400).
    expect(refreshes[0].data).toBeUndefined();
    expect(refreshes[0].withCredentials).toBe(true);
  });

  it("retries a 401 after the access token expires using one shared refresh", async () => {
    setSessionAccessToken("synthetic-expired");
    const calls = fakeApi((config) => {
      if (config.url === "/auth/admin/refresh-token") return { status: 200, data: { data: { accessToken: "synthetic-renewed" } } };
      return String(config.headers?.Authorization) === "Bearer synthetic-renewed"
        ? { status: 200, data: {} }
        : { status: 401, data: { errorCode: "AUTH_TOKEN_INVALID" } };
    });
    const results = await Promise.all([apiClient.get("/a"), apiClient.get("/b"), apiClient.get("/c")]);
    expect(results.map(r => r.status)).toEqual([200, 200, 200]);
    expect(calls.filter(c => c.url === "/auth/admin/refresh-token")).toHaveLength(1);
  });

  it("clears the session when the refresh session is not an Admin session", async () => {
    setSessionAccessToken("synthetic-expired");
    fakeApi((config) => config.url === "/auth/admin/refresh-token"
      ? { status: 403, data: { message: ADMIN_ACCESS_DENIED_MESSAGE } }
      : { status: 401, data: {} });
    await expect(apiClient.get("/admin/synthetic")).rejects.toThrow("Synthetic 403");
    expect(getSessionAccessToken()).toBeNull();
  });
});

describe("D-07 admin sign-in gateway", () => {
  it("shows the API's access-denied message when a renter or agent signs in", async () => {
    fakeApi(() => ({ status: 403, data: { message: ADMIN_ACCESS_DENIED_MESSAGE } }));
    const store = newStore();
    const result = await store.dispatch(login({ email: "renter@example.invalid", password: "synthetic" }));
    expect(result.type).toBe(login.rejected.type);
    expect(store.getState().auth.error).toBe(ADMIN_ACCESS_DENIED_MESSAGE);
    expect(store.getState().auth.user).toBeNull();
    expect(getSessionAccessToken()).toBeNull();
  });

  it("keeps invalid credentials an invalid-credentials error", async () => {
    fakeApi(() => ({ status: 401, data: { message: "Invalid email or password." } }));
    const store = newStore();
    await store.dispatch(login({ email: "admin@example.invalid", password: "wrong" }));
    expect(store.getState().auth.error).toBe("Invalid email or password.");
  });

  it("never stores a non-admin session even if a login response were accepted", async () => {
    fakeApi(() => ({ status: 200, data: { data: { user: { role: "Agent" }, accessToken: "synthetic-agent", expiresIn: "7d", mustChangePassword: false } } }));
    const store = newStore();
    await store.dispatch(login({ email: "agent@example.invalid", password: "synthetic" }));
    expect(store.getState().auth.error).toBe(ADMIN_ACCESS_DENIED_MESSAGE);
    expect(store.getState().auth.user).toBeNull();
    expect(getSessionAccessToken()).toBeNull();
  });

  it("admits an administrator", async () => {
    fakeApi(() => ({ status: 200, data: { data: { user: { role: "Admin", email: "admin@example.invalid" }, accessToken: "synthetic-admin", expiresIn: "7d", mustChangePassword: false } } }));
    const store = newStore();
    await store.dispatch(login({ email: "admin@example.invalid", password: "synthetic" }));
    expect(store.getState().auth.user?.role).toBe("Admin");
    expect(getSessionAccessToken()).toBe("synthetic-admin");
  });

  it("does not restore a non-admin profile into the Admin portal", async () => {
    fakeApi(config => config.url === "/auth/admin/refresh-token"
      ? { status: 200, data: { data: { accessToken: "synthetic" } } }
      : { status: 200, data: profile("Renter") });
    const store = newStore();
    const result = await store.dispatch(bootstrapAdminSession());
    expect(result.type).toBe(bootstrapAdminSession.rejected.type);
    expect(store.getState().auth.user).toBeNull();
    expect(getSessionAccessToken()).toBeNull();
  });
});
