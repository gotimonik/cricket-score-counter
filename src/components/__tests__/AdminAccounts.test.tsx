import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import AdminDataPage from "../AdminDataPage";
import AdminService from "../../services/AdminService";
import AuthService from "../../services/AuthService";

jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: "/admin/data", search: "", hash: "" }), useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../../hooks/useUrlTab", () => ({ __esModule: true, default: () => ["accounts", jest.fn()] }));
jest.mock("../AppBar", () => ({ __esModule: true, default: () => null }));
jest.mock("../MetaHelmet", () => ({ __esModule: true, default: () => null }));

const account = (id: string, name: string, userType: "free" | "premium") => ({ id, name, email: `${id}@x.example`, phone: "", userType, premiumUntil: "", banned: false, createdAt: "2026-12-01T00:00:00Z" });
const zero = { total: 0, byStatus: {} };

test("an admin gives Premium for a time or without an end, and takes it back", async () => {
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
  jest.spyOn(AuthService, "getUser").mockReturnValue({ id: "me" });
  const sync = jest.spyOn(AuthService, "syncUserType").mockResolvedValue(undefined);
  jest.spyOn(AdminService, "overview").mockResolvedValue({ users: { total: 2, newThisWeek: 0 }, players: { registered: 0, records: 0, suspended: 0 }, tournaments: { ...zero, newThisWeek: 0 }, matches: { tournament: zero, friendly: zero, newThisWeek: 0 }, connectedNow: 0 });
  jest.spyOn(AdminService, "users").mockResolvedValue({ users: [account("me", "Monik", "free"), account("b", "Asha", "premium")], pagination: { page: 1, limit: 25, total: 2, totalPages: 1, hasMore: false } });
  const set = jest.spyOn(AdminService, "setUserType").mockResolvedValue({ userType: "premium", premiumUntil: "" });
  render(<SWRConfig value={{ provider: () => new Map() }}><AdminDataPage /></SWRConfig>);

  const inDialog = async (open: string, press: string[]) => {
    fireEvent.click(await screen.findByRole("button", { name: open }));
    const dialog = await screen.findByRole("dialog");
    press.forEach((name) => fireEvent.click(within(dialog).getByRole("button", { name })));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  };
  await inDialog("Make Premium", ["No end", "Make Premium"]);
  expect(set).toHaveBeenLastCalledWith("me", "premium", undefined);
  // His own account: at once on this phone.
  expect(sync).toHaveBeenCalledTimes(1);
  await inDialog("Change", ["1 year", "Save"]);
  const until = new Date(set.mock.calls[1][2]!);
  expect(until.getFullYear()).toBe(new Date().getFullYear() + 1);
  await inDialog("Make free", ["Make free"]);
  expect(set).toHaveBeenLastCalledWith("b", "free", undefined);
  expect(sync).toHaveBeenCalledTimes(1);
});
