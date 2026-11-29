import { afterEach, expect, it } from "vitest";
import type { AxiosAdapter } from "axios";
import { apiClient } from "../../lib/apiClient";
import { getSessionAccessToken, setSessionAccessToken } from "../../lib/sessionToken";

// Characterizes the forced-logout path whose navigation was changed from a
// location.href assignment to location.replace("/signin"). jsdom cannot
// perform document navigation; it logs "Not implemented: navigation" here.
const originalAdapter = apiClient.defaults.adapter;
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  setSessionAccessToken(null);
});

const rejectWith = (status: number, data: unknown): AxiosAdapter => async config =>
  Promise.reject(Object.assign(new Error(`Synthetic ${status}`), { config, response: { status, data, headers: {}, config, statusText: "" }, isAxiosError: true }));

it("clears the in-memory session and rejects when the API reports a blocked email", async () => {
  setSessionAccessToken("synthetic-admin-token");
  apiClient.defaults.adapter = rejectWith(403, { errorCode: "EMAIL_BLOCKED" });
  await expect(apiClient.get("/admin/synthetic")).rejects.toThrow("Synthetic 403");
  expect(getSessionAccessToken()).toBeNull();
});

it("keeps the session for ordinary non-authentication failures", async () => {
  setSessionAccessToken("synthetic-admin-token");
  apiClient.defaults.adapter = rejectWith(500, { message: "Synthetic failure" });
  await expect(apiClient.get("/admin/synthetic")).rejects.toThrow("Synthetic 500");
  expect(getSessionAccessToken()).toBe("synthetic-admin-token");
});
