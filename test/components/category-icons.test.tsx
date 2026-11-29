import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MovingDiscountsPage from "../../app/(admin)/moving-discounts/page";
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/apiClient", () => ({ apiClient: api }));
vi.mock("@/components/DisclaimerEditor", () => ({ default: () => null }));
function setup(iconUrl?: string) {
  api.get.mockImplementation(async (url: string) => ({ data: { data: url.includes("categories") ? { categories: [{ _id: "category", title: "Moving Companies", slug: "moving-companies", isActive: true, iconUrl }] } : { items: [] } } }));
}
it("uploads to an existing category and refreshes its configured icon", async () => {
  setup();
  api.post.mockImplementation(async () => { setup("https://storage.example/new.png"); return {}; });
  render(<MovingDiscountsPage />);
  const input = await screen.findByLabelText("Upload icon for Moving Companies");
  const file = new File(["synthetic"], "icon.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByText("Replace Icon");
  const call = api.post.mock.calls[0];
  expect(call[0]).toBe("/moving-discounts/admin/categories/category/icon");
  expect((call[1] as FormData).get("icon")).toBe(file);
});
it("rejects executable SVG before upload", async () => {
  setup(); api.post.mockClear();
  render(<MovingDiscountsPage />);
  fireEvent.change(await screen.findByLabelText("Upload icon for Moving Companies"), { target: { files: [new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })] } });
  expect(await screen.findByText("Choose a PNG, JPEG, or WebP icon up to 1 MB.")).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});
it("retains replacement action after a failed upload", async () => {
  setup("https://storage.example/old.png"); api.post.mockRejectedValue(new Error("Synthetic upload failure"));
  render(<MovingDiscountsPage />);
  fireEvent.change(await screen.findByLabelText("Upload icon for Moving Companies"), { target: { files: [new File(["png"], "x.png", { type: "image/png" })] } });
  await waitFor(() => expect(api.post).toHaveBeenCalled());
  expect(await screen.findByText("Synthetic upload failure")).toBeTruthy();
  expect(screen.getByText("Replace Icon")).toBeTruthy();
});
