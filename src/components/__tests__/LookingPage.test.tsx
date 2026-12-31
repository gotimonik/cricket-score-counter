import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import LookingPage from "../looking/LookingPage";
import LookingService, { type LookingPost } from "../../services/LookingService";
import AuthService from "../../services/AuthService";
import { dayText, todayText } from "../looking/labels";

const mockNavigate = jest.fn();
let mockParams = new URLSearchParams();
jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => mockNavigate,
    useLocation: () => ({ pathname: "/looking", search: "", state: null }),
    useSearchParams: () => [mockParams, jest.fn()],
  }),
  { virtual: true },
);
// Fills in {{name}} like the real app does.
jest.mock("react-i18next", () => {
  const t = (text: string, values: Record<string, unknown> = {}) => text.replace(/{{(\w+)}}/g, (_, key) => String(values[key]));
  return { useTranslation: () => ({ t }) };
});
jest.mock("../AppBar", () => () => null);
jest.mock("../MetaHelmet", () => () => null);
jest.mock("../PageTitleWithBack", () => ({ children }: { children: React.ReactNode }) => <h1>{children}</h1>);
jest.mock("../../services/PlayerAccountService", () => ({ __esModule: true, playerAvatarSrc: () => "", default: { getMyPlayer: () => Promise.resolve({ player: { city: "Pune" } }) } }));
jest.mock("../../services/AuthService", () => ({ __esModule: true, default: { isLoggedIn: jest.fn(), getUser: () => null, subscribe: () => () => undefined, request: jest.fn() } }));
jest.mock("../../services/LookingService", () => ({
  __esModule: true,
  LOOKING_KINDS: ["players", "team", "opponent", "umpire", "scorer"],
  LOOKING_ROLES: ["Batter", "Bowler", "All-rounder", "Wicketkeeper"],
  default: { list: jest.fn(), mine: jest.fn(), create: jest.fn(), reply: jest.fn(), report: jest.fn(), block: jest.fn(), close: jest.fn(), remove: jest.fn(), unblock: jest.fn() },
}));

const service = LookingService as jest.Mocked<typeof LookingService>;
const loggedIn = AuthService.isLoggedIn as jest.Mock;
const post = (change: Partial<LookingPost> = {}): LookingPost => ({
  id: "p1", kind: "players", city: "Pune", date: "2030-01-09", roles: ["Bowler"], ball: "leather", teamName: "River Kings",
  details: "Two bowlers for Sunday.", createdAt: new Date().toISOString(), expiresAt: "2030-01-10T00:00:00.000Z",
  by: { name: "Asha Rao", player: null }, mine: false, replied: false, contact: "", ...change,
});
const page = { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false } as never;

beforeEach(() => {
  jest.resetAllMocks();
  mockParams = new URLSearchParams();
  loggedIn.mockReturnValue(true);
  service.list.mockResolvedValue({ posts: [post()], pagination: page });
});

test("the board shows who needs what, where and when", async () => {
  render(<LookingPage />);
  const card = await screen.findByRole("article", { name: "River Kings needs players" });
  ["Pune", "Bowler", "Leather ball", "Two bowlers for Sunday.", "Asha Rao", dayText("2030-01-09")].forEach((text) => expect(within(card).getByText(text)).toBeInTheDocument());
});

test("replying shows the number the poster left", async () => {
  service.reply.mockResolvedValue({ contact: "+911234567890" });
  render(<LookingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "I bowl fast" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  expect(await screen.findByText("Reply sent")).toBeInTheDocument();
  expect(service.reply).toHaveBeenCalledWith("p1", "I bowl fast", "");
  expect(within(screen.getByRole("dialog")).getByRole("link", { name: "+911234567890" })).toHaveAttribute("href", "tel:+911234567890");
});

test("signed out: replying and posting ask to sign in first", async () => {
  loggedIn.mockReturnValue(false);
  render(<LookingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/login", { state: { next_redirect: "/looking" } });
  fireEvent.click(screen.getByRole("button", { name: "Post what you need" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/login", { state: { next_redirect: "/looking?new=1" } });
  expect(service.reply).not.toHaveBeenCalled();
});

test("a refused post keeps what was typed and says why", async () => {
  service.create.mockRejectedValueOnce(new Error("Links aren't allowed here.")).mockResolvedValueOnce({ post: post() });
  render(<LookingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Post what you need" }));
  fireEvent.click(screen.getByRole("button", { name: "A team to play for" }));
  await waitFor(() => expect(screen.getByLabelText("Which city or area?")).toHaveValue("Pune"));
  fireEvent.click(screen.getByRole("radio", { name: "Tomorrow" }));
  fireEvent.click(screen.getByRole("button", { name: "Add how you play or ball type" }));
  expect(screen.queryByLabelText("Team name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Batter" }));
  fireEvent.change(screen.getByLabelText("Your message (optional)"), { target: { value: "see www.x.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByText("Links aren't allowed here.")).toBeInTheDocument();
  expect(screen.getByLabelText("Your message (optional)")).toHaveValue("see www.x.com");
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByText(/Your post is on the board/)).toBeInTheDocument();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  expect(service.create).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "team", city: "Pune", roles: ["Batter"], teamName: "", date: todayText(tomorrow) }));
});

test("report and block are one tap away on every post", async () => {
  service.report.mockResolvedValue({ reported: true });
  service.block.mockResolvedValue({ blocked: true });
  render(<LookingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Report or block Asha Rao" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Report" }));
  fireEvent.click(await screen.findByLabelText("Looks like a scam"));
  fireEvent.click(screen.getByRole("button", { name: "Send report" }));
  await waitFor(() => expect(service.report).toHaveBeenCalledWith("p1", "scam", undefined));
  // Once the dialog has faded out, the page behind it can be used again.
  fireEvent.click(await screen.findByRole("button", { name: "Report or block Asha Rao" }, { timeout: 4000 }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Block Asha Rao" }));
  fireEvent.click(await screen.findByRole("button", { name: "Block" }));
  await waitFor(() => expect(service.block).toHaveBeenCalledWith("p1", undefined));
});

test("my posts show each reply with its number, and can be closed", async () => {
  mockParams = new URLSearchParams("tab=mine");
  service.close.mockResolvedValue({ closed: true });
  service.mine.mockResolvedValue({
    posts: [{ ...post({ mine: true }), state: "open", replies: [{ id: "r1", message: "I can play", contact: "+4412345678", createdAt: new Date().toISOString(), by: { name: "Tom", player: null } }] }],
    sent: [],
    blocked: [{ id: "b1", name: "Pest" }],
  });
  render(<LookingPage />);
  expect(await screen.findByText("I can play")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "+4412345678" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Unblock" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Found it, close the post" }));
  await waitFor(() => expect(service.close).toHaveBeenCalledWith("p1"));
});

test("the place opens Google Maps when there is a link, and only a real Google Maps link", async () => {
  const mapUrl = "https://maps.app.goo.gl/AbC123";
  service.list.mockResolvedValue({ posts: [post({ mapUrl }), post({ id: "p2", city: "Leeds", mapUrl: "https://google.com.evil.test/maps" })], pagination: page });
  render(<LookingPage />);
  expect(await screen.findByRole("link", { name: "Pune, open in Google Maps" })).toHaveAttribute("href", mapUrl);
  expect(screen.getByText("Leeds")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Leeds/ })).toBeNull();
});
