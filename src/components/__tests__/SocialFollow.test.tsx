import React from "react";
import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import SocialFollow from "../home/SocialFollow";
import AuthService from "../../services/AuthService";
import { maySocialOffer, socialLater } from "../../utils/socialOffer";
import { pushState } from "../../utils/push";

jest.mock("../../services/AuthService", () => ({ __esModule: true, default: { isLoggedIn: jest.fn() } }));
jest.mock("../../utils/push", () => ({ pushState: jest.fn() }));

const on = (day: string) => new Date(`${day}T12:00:00`);
const cameBefore = () => maySocialOffer(on("2026-01-01"));
const open = async () => {
  const view = render(<SocialFollow />);
  // Lets the check for the notifications card answer.
  await act(() => Promise.resolve());
  return view;
};
const title = "Enjoying Cricket Score Counter?";

beforeEach(() => {
  localStorage.clear();
  (AuthService.isLoggedIn as jest.Mock).mockReturnValue(false);
  (pushState as jest.Mock).mockResolvedValue("unsupported");
});

it("stays away on the first day and comes on a later one", () => {
  expect(maySocialOffer(on("2026-01-01"))).toBe(false);
  expect(maySocialOffer(on("2026-01-01"))).toBe(false);
  expect(maySocialOffer(on("2026-01-02"))).toBe(true);
});

it("after 'Not now' asks once more a month later, then never", () => {
  cameBefore();
  socialLater(on("2026-01-02").getTime());
  expect(maySocialOffer(on("2026-01-20"))).toBe(false);
  expect(maySocialOffer(on("2026-02-10"))).toBe(true);
  socialLater(on("2026-02-10").getTime());
  expect(maySocialOffer(on("2027-02-10"))).toBe(false);
});

it("shows nothing to a new visitor", async () => {
  await open();
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});

it("links to the four pages and doesn't come back once one was opened", async () => {
  cameBefore();
  const view = await open();
  expect(screen.getByRole("link", { name: "Subscribe on YouTube" })).toHaveAttribute("href", "https://www.youtube.com/@cricketscorecounter?sub_confirmation=1");
  expect(screen.getByRole("link", { name: "Facebook" })).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("link", { name: "X" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Instagram" }));
  expect(screen.getByText(title)).toBeInTheDocument();
  view.unmount();
  await open();
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});

it("closes on 'Not now'", async () => {
  cameBefore();
  await open();
  fireEvent.click(screen.getByRole("button", { name: "Not now" }));
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});

it("waits while the notifications card is there", async () => {
  cameBefore();
  (AuthService.isLoggedIn as jest.Mock).mockReturnValue(true);
  (pushState as jest.Mock).mockResolvedValue("prompt");
  await open();
  expect(screen.queryByText(title)).not.toBeInTheDocument();
});
