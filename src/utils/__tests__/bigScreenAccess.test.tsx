import "@testing-library/jest-dom";
import React from "react";
import { Capacitor } from "@capacitor/core";
import { fireEvent, render, screen } from "@testing-library/react";
import SponsorsCard from "../../components/tournament/SponsorsCard";
import AuthService from "../../services/AuthService";
import { canManageBigScreen } from "../bigScreenAccess";
import { readSponsors } from "../sponsors";

const as = (email: string) => {
  jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(true);
  jest.spyOn(AuthService, "getUser").mockReturnValue({ email } as ReturnType<typeof AuthService.getUser>);
};
afterEach(() => jest.restoreAllMocks());

test("only the owner's account, and only on the website", () => {
  expect(canManageBigScreen()).toBe(false);
  as("someone@example.com");
  expect(canManageBigScreen()).toBe(false);
  as("GotiMonik@gmail.com");
  expect(canManageBigScreen()).toBe(true);
  jest.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
  expect(canManageBigScreen()).toBe(false);
  // In the apps a sponsor is a logo, as before.
  expect(readSponsors([{ id: "a", name: "Shop", roles: ["six"], videoUrl: "https://x.example/a.mp4" }])).toEqual([{ id: "a", name: "Shop", logoUrl: "", link: "", dark: false }]);
});

test("other organizers get the sponsor form they had", () => {
  as("someone@example.com");
  const { unmount } = render(<SponsorsCard tournamentId="t" sponsors={[]} onSaved={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "Add sponsor" }));
  expect(screen.getByLabelText(/Website/)).toBeInTheDocument();
  expect(screen.queryByText("What it plays")).not.toBeInTheDocument();
  expect(screen.queryByText("What kind of sponsor?")).not.toBeInTheDocument();
  unmount();
  as("gotimonik@gmail.com");
  render(<SponsorsCard tournamentId="t" sponsors={[]} onSaved={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "Add sponsor" }));
  expect(screen.getByText("What it plays")).toBeInTheDocument();
});
