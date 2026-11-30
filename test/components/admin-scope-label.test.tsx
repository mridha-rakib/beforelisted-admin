import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AdminScopeToggle } from "../../components/adminScope/AdminScopeToggle";

const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/store/hooks", () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: () => ({ scopeLoadingById: {}, scopeErrorById: {} }),
}));
vi.mock("@/store/adminRequestsSlice", () => ({
  selectAdminRequests: vi.fn(),
  toggleAdminRequestScope: vi.fn(),
}));

it("labels a match-locked All Market request with the canonical Upcoming (M) text", () => {
  render(<AdminScopeToggle requestId="request" currentScope="All Market" locked />);
  expect(screen.getByText("Upcoming (M)")).toBeTruthy();
  expect(screen.queryByText("Upcoming(m)")).toBeNull();
  const toggle = screen.getByRole("switch");
  expect(toggle).toHaveProperty("disabled", true);
  expect(toggle.getAttribute("aria-label")).toBe("Scope locked. Currently All Market.");
});

it("keeps the unlocked All Market / Upcoming choices unchanged", () => {
  render(<AdminScopeToggle requestId="request" currentScope="Upcoming" />);
  expect(screen.getByText("All Market")).toBeTruthy();
  expect(screen.getByText("Upcoming")).toBeTruthy();
  expect(screen.queryByText("Upcoming (M)")).toBeNull();
  expect(screen.getByRole("switch")).toHaveProperty("disabled", false);
});
