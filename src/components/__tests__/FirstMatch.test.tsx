import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Capacitor } from "@capacitor/core";
import AuthService from "../../services/AuthService";
import FirstMatch from "../home/FirstMatch";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });

let native: jest.SpyInstance;
let signedIn: jest.SpyInstance;
beforeEach(() => {
  localStorage.clear();
  native = jest.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
  signedIn = jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());
const title = () => screen.queryByRole("heading", { name: "Score your first match" });

test("new people in the app get straight to scoring", () => {
  render(<FirstMatch />);
  expect(title()).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Start a match" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/create-game");
  fireEvent.click(screen.getByRole("button", { name: "I have a game code" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/join-game");
});

test("gone after a match was started, when signed in, and never on the website", () => {
  localStorage.setItem("csc-last-match-length", "{}");
  const first = render(<FirstMatch />);
  expect(title()).toBeNull();
  first.unmount();
  localStorage.clear();
  signedIn.mockReturnValue(true);
  const second = render(<FirstMatch />);
  expect(title()).toBeNull();
  second.unmount();
  signedIn.mockReturnValue(false);
  native.mockReturnValue(false);
  render(<FirstMatch />);
  expect(title()).toBeNull();
});
