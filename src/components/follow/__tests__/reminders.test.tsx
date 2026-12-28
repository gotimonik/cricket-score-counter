import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import AuthService from "../../../services/AuthService";
import FollowService from "../../../services/FollowService";
import * as push from "../../../utils/push";
import AlertSettings from "../AlertSettings";
import PushOffer from "../PushOffer";

jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: "/" }) }), { virtual: true });

beforeEach(() => {
  localStorage.clear();
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
});
afterEach(() => jest.restoreAllMocks());
const offer = async (state: push.PushState) => {
  jest.spyOn(push, "pushState").mockResolvedValue(state);
  const view = render(<PushOffer />);
  await act(async () => undefined);
  return view;
};
const title = "Get your figures on your phone";

test("offers reminders only where the phone was never asked", async () => {
  for (const state of ["unsupported", "granted", "denied"] as const) {
    const view = await offer(state);
    expect(screen.queryByText(title)).not.toBeInTheDocument();
    view.unmount();
  }
  await offer("prompt");
  const enable = jest.spyOn(push, "enablePush").mockResolvedValue("granted");
  fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
  await act(async () => undefined);
  expect(enable).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});

test("not now: once more after a month, then never", async () => {
  const start = Date.now();
  const clock = jest.spyOn(Date, "now");
  const later = async (days: number, shown: boolean) => {
    clock.mockReturnValue(start + days * 86_400_000);
    const view = await offer("prompt");
    expect(Boolean(screen.queryByText(title))).toBe(shown);
    if (shown) fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    view.unmount();
  };
  await later(0, true);
  await later(29, false);
  await later(31, true);
  await later(400, false);
});

test("settings show the new switches only when the server knows them", async () => {
  const old = { matchStart: true, wickets: true, milestones: true, results: true };
  jest.spyOn(push, "pushState").mockResolvedValue("unsupported");
  const list = jest.spyOn(FollowService, "list").mockResolvedValue({ prefs: old, follows: [] });
  const view = render(<AlertSettings />);
  await screen.findByText("Wickets");
  expect(screen.queryByText("Your figures")).not.toBeInTheDocument();
  view.unmount();
  list.mockResolvedValue({ prefs: { ...old, reminders: true, myFigures: true, nearby: false }, follows: [] });
  const save = jest.spyOn(FollowService, "setPrefs").mockResolvedValue({ prefs: old });
  render(<AlertSettings />);
  await screen.findByText("Your figures");
  expect(screen.getByRole("checkbox", { name: /New posts in your city/ })).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: /Reminders/ }));
  expect(save).toHaveBeenCalledWith({ reminders: false });
});
