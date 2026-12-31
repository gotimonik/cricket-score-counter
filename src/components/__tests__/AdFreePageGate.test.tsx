import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen } from "@testing-library/react";
import AdFreePageGate from "../AdFreePageGate";

let mockPath = "/";
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: mockPath }) }), { virtual: true });

const reload = jest.fn();
const page = () => <AdFreePageGate><p>the page</p></AdFreePageGate>;
const addGoogle = () => {
  const s = document.createElement("script");
  s.setAttribute("src", "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=x");
  s.type = "text/plain";
  document.head.appendChild(s);
};

beforeAll(() => {
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
});
beforeEach(() => {
  reload.mockClear();
  document.head.innerHTML = "";
  mockPath = "/";
});

test("from a page with Google's ads to scoring: loaded for real, and nothing of it is drawn before", () => {
  addGoogle();
  const { rerender } = render(page());
  expect(screen.getByText("the page")).toBeInTheDocument();
  expect(document.documentElement).not.toHaveAttribute("data-no-ads");
  mockPath = "/create-game";
  rerender(page());
  expect(reload).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("the page")).not.toBeInTheDocument();
  expect(document.documentElement).toHaveAttribute("data-no-ads");
});

test("the page the browser opened with is not loaded again when the script turns up, only when they come back to it", () => {
  addGoogle();
  mockPath = "/join-game/ABC234";
  const { rerender } = render(page());
  rerender(page());
  expect(reload).not.toHaveBeenCalled();
  expect(screen.getByText("the page")).toBeInTheDocument();
  mockPath = "/";
  rerender(page());
  mockPath = "/join-game/ABC234";
  rerender(page());
  expect(reload).toHaveBeenCalledTimes(1);
});

test("no script, or a page that may have ads: nothing happens", () => {
  const { rerender } = render(page());
  mockPath = "/create-game";
  rerender(page());
  addGoogle();
  rerender(page());
  mockPath = "/learn";
  rerender(page());
  expect(reload).not.toHaveBeenCalled();
  expect(document.documentElement).not.toHaveAttribute("data-no-ads");
});

test("signing in with a premium account: hidden at once, the script goes with the next page", () => {
  addGoogle();
  const { rerender } = render(page());
  mockPath = "/login";
  rerender(page());
  act(() => {
    localStorage.setItem("cricket-auth-token", "t");
    localStorage.setItem("cricket-auth-user", JSON.stringify({ id: "1", userType: "premium" }));
    window.dispatchEvent(new Event("auth-session-changed"));
  });
  expect(document.documentElement).toHaveAttribute("data-no-ads");
  expect(reload).not.toHaveBeenCalled();
  mockPath = "/tournaments";
  rerender(page());
  expect(reload).toHaveBeenCalledTimes(1);
  localStorage.clear();
});
