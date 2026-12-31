import "@testing-library/jest-dom";
import React from "react";
import { Capacitor } from "@capacitor/core";
import { fireEvent, render, screen } from "@testing-library/react";
import SponsorsCard from "../../components/tournament/SponsorsCard";
import { canManageBigScreen } from "../bigScreenAccess";
import { readSponsors } from "../sponsors";

afterEach(() => jest.restoreAllMocks());

test("for everyone, but only on the website", () => {
  expect(canManageBigScreen()).toBe(true);
  const { unmount } = render(<SponsorsCard tournamentId="t" sponsors={[]} onSaved={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "Add sponsor" }));
  expect(screen.getByText("What it plays")).toBeInTheDocument();
  unmount();

  jest.spyOn(Capacitor, "isNativePlatform").mockReturnValue(true);
  expect(canManageBigScreen()).toBe(false);
  // In the apps a sponsor is a logo, as before.
  expect(readSponsors([{ id: "a", name: "Shop", roles: ["six"], videoUrl: "https://x.example/a.mp4" }])).toEqual([{ id: "a", name: "Shop", logoUrl: "", link: "", dark: false }]);
  render(<SponsorsCard tournamentId="t" sponsors={[]} onSaved={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "Add sponsor" }));
  expect(screen.getByLabelText(/Website/)).toBeInTheDocument();
  expect(screen.queryByText("What it plays")).not.toBeInTheDocument();
  expect(screen.queryByText("What kind of sponsor?")).not.toBeInTheDocument();
});
