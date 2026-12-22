import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AuthService from "../../../services/AuthService";
import FollowService from "../../../services/FollowService";
import { linkOf } from "../../../utils/push";
import AlertSettings from "../AlertSettings";
import FollowButton from "../FollowButton";

const mockNavigate = jest.fn();
jest.mock(
  "react-router-dom",
  () => ({ useNavigate: () => mockNavigate, useLocation: () => ({ pathname: "/t/1" }) }),
  { virtual: true },
);

afterEach(() => jest.restoreAllMocks());

test("signed out: asks to sign in and comes back", () => {
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(false);
  const status = jest.spyOn(FollowService, "isFollowing");
  render(<FollowButton kind="tournament" id="1" />);
  fireEvent.click(screen.getByRole("button", { name: "Follow" }));
  expect(mockNavigate).toHaveBeenCalledWith("/login", { state: { next_redirect: "/t/1" } });
  expect(status).not.toHaveBeenCalled();
});

test("follow, then unfollow", async () => {
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
  jest.spyOn(FollowService, "isFollowing").mockResolvedValue({ following: false });
  const follow = jest.spyOn(FollowService, "follow").mockResolvedValue({ following: true });
  const unfollow = jest.spyOn(FollowService, "unfollow").mockResolvedValue({ following: false });
  render(<FollowButton kind="tournament" id="1" />);
  await act(async () => undefined);
  fireEvent.click(screen.getByRole("button", { name: "Follow" }));
  expect(await screen.findByRole("button", { name: "Following" })).toHaveAttribute("aria-pressed", "true");
  expect(follow).toHaveBeenCalledWith("tournament", "1");
  await waitFor(() => expect(screen.getByRole("button", { name: "Following" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Following" }));
  expect(await screen.findByRole("button", { name: "Follow" })).toBeInTheDocument();
  expect(unfollow).toHaveBeenCalledWith("tournament", "1");
});

test("alert settings: a switch that can't be saved goes back, and unfollow removes the row", async () => {
  jest.spyOn(FollowService, "list").mockResolvedValue({
    prefs: { matchStart: true, wickets: true, milestones: true, results: true },
    follows: [{ kind: "player", id: "p1", name: "Asha", detail: "Pune", imageUrl: "" }],
  });
  jest.spyOn(FollowService, "setPrefs").mockRejectedValue(new Error("No connection"));
  jest.spyOn(FollowService, "unfollow").mockResolvedValue({ following: false });
  render(<AlertSettings />);
  const wickets = await screen.findByRole("checkbox", { name: /Wickets/ });
  fireEvent.click(wickets);
  expect(wickets).not.toBeChecked();
  expect(await screen.findByText("No connection")).toBeInTheDocument();
  expect(wickets).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Unfollow Asha" }));
  expect(await screen.findByText(/You don't follow anything yet/)).toBeInTheDocument();
});

test("a tapped notification only opens the app's own pages", () => {
  expect(linkOf({ link: "/join-game/TABC234" })).toBe("/join-game/TABC234");
  [{ link: "//evil.com" }, { link: "/\\evil.com" }, { link: "https://evil.com" }, { link: 3 }, {}, null].forEach((d) => expect(linkOf(d)).toBe(""));
});
