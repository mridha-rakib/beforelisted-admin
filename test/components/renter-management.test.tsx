import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RentersPage from "../../app/(admin)/renters/page";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/apiClient", () => ({ apiClient: api }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("keeps renter opt-out locked, shows missing dates and sends search/page parameters", async () => {
  api.get.mockResolvedValue({ data: { data: [{ _id: "renter", fullName: "Synthetic Renter", email: "renter@example.invalid", phoneNumber: "5550100", registrationDate: null, marketing_emails: "Unsubscribed", marketing_unsubscribed_source: "Renter", referralInfo: {}, totalListings: 0 }], pagination: { currentPage: 1, totalPages: 2, totalItems: 11, itemsPerPage: 10, hasNext: true, hasPrev: false, nextPage: 2, prevPage: null } } });
  render(<RentersPage />);
  expect(await screen.findByText("Synthetic Renter")).toBeTruthy();
  expect(screen.getByText("Unavailable")).toBeTruthy();
  const checkbox = screen.getByRole("checkbox", { name: "Marketing emails for Synthetic Renter" }) as HTMLInputElement;
  expect(checkbox.checked).toBe(false);
  expect(checkbox.disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: ">" }));
  await waitFor(() => expect(api.get).toHaveBeenCalledWith("/renter/admin/renters", { params: { page: 2, limit: 10 } }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: " Synthetic " } });
  await waitFor(() => expect(api.get).toHaveBeenCalledWith("/renter/admin/renters", { params: { page: 1, limit: 10, search: "Synthetic" } }));
  expect(api.post).not.toHaveBeenCalled();
});
