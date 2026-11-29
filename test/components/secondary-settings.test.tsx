import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AgentDetails from "../../app/(admin)/agent-management/[id]/page";
const mock = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), dispatch: vi.fn() }));
vi.mock("@/lib/apiClient", () => ({ apiClient: mock }));
vi.mock("@/store/hooks", () => ({ useAppDispatch: () => mock.dispatch, useAppSelector: () => null }));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "agent" }), useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock("@/components/AgentContactCard", () => ({ default: () => null }));

it("clears CRM with an optional address and posts the exact empty payload", async () => {
  mock.get.mockResolvedValue({ data: { data: { secondaryEmail: "crm@example.invalid", secondaryEmailIsCrm: true } } });
  mock.put.mockResolvedValue({ data: { data: { secondaryEmail: "", secondaryEmailIsCrm: false } } });
  render(<AgentDetails />);
  const input = await screen.findByLabelText("Secondary Email");
  const crm = screen.getByRole("checkbox", { name: /CRM address/ }) as HTMLInputElement;
  expect(crm.checked).toBe(true);
  fireEvent.change(input, { target: { value: "" } });
  expect(crm.checked).toBe(false);
  expect(crm.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(mock.put).toHaveBeenCalledWith("/agent/admin/agent/secondary-email", { secondaryEmail: "", secondaryEmailIsCrm: false }));
  expect(await screen.findByRole("status")).toBeTruthy();
});

it("reports API failure without showing a saved status", async () => {
  mock.get.mockResolvedValue({ data: { data: {} } });
  mock.put.mockRejectedValue(new Error("Synthetic update rejected"));
  render(<AgentDetails />);
  const input = await screen.findByLabelText("Secondary Email");
  fireEvent.change(input, { target: { value: "copy@example.invalid" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Synthetic update rejected");
  expect(screen.queryByRole("status")).toBeNull();
});
