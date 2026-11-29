import { expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import AllMarketShareHistory from "../../components/AllMarketShareHistory";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/apiClient", () => ({ apiClient: api }));

it("renders private history with origin and uncertain delivery without executing note HTML", async () => {
  api.get.mockResolvedValue({ data: { data: { history: [{ eventId: "event", requestId: "request", registeredAgentId: "agent", sharedAt: "2026-01-01T12:00:00Z", notes: "<script>unsafe</script>", origin: "system_unmatch", notificationStatus: "not_dispatched" }] } } });
  const { container } = render(<AllMarketShareHistory requestId="request" />);
  expect(await screen.findByText("Origin: system_unmatch")).toBeTruthy();
  expect(screen.getByText("Notification status: not_dispatched")).toBeTruthy();
  expect(screen.getByText("<script>unsafe</script>")).toBeTruthy();
  expect(container.querySelector("script")).toBeNull();
  expect(screen.getByText(/not proof of delivery/)).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith("/pre-market/admin/requests/request/all-market-shares");
});

it("hides a previous request immediately and ignores its late response", async () => {
  let release!: (value: unknown) => void;
  api.get.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
    .mockResolvedValueOnce({ data: { data: { history: [] } } });
  const { rerender } = render(<AllMarketShareHistory requestId="old" />);
  rerender(<AllMarketShareHistory requestId="new" />);
  expect(await screen.findByText("No recorded All Market shares.")).toBeTruthy();
  await act(async () => {
    release({ data: { data: { history: [{ eventId: "old-event", notes: "Old private notes" }] } } });
  });
  expect(screen.queryByText("Old private notes")).toBeNull();
});

it("shows a controlled lookup error and clears it for a new request", async () => {
  api.get.mockRejectedValueOnce(new Error("Synthetic lookup failure"))
    .mockResolvedValueOnce({ data: { data: { history: [] } } });
  const { rerender } = render(<AllMarketShareHistory requestId="failed" />);
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Unable to load share history.");
  rerender(<AllMarketShareHistory requestId="ready" />);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(await screen.findByText("No recorded All Market shares.")).toBeTruthy();
});
