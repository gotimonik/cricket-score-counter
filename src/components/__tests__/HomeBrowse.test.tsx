import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import HomeBrowse from "../home/HomeBrowse";

jest.mock(
  "react-router-dom",
  () => ({ Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => <a href={to} {...rest}>{children}</a> }),
  { virtual: true },
);

test("every place is one tap away, and my player card goes through sign-up", () => {
  const onMyCard = jest.fn();
  render(<HomeBrowse onMyCard={onMyCard} />);
  const menu = within(screen.getByRole("navigation", { name: "Where do you want to go?" }));
  expect(menu.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
    "/auction", "/explore/live", "/explore/tournaments", "/explore", "/explore/leaderboards", "/looking", "/match-history", "/my-teams",
  ]);
  fireEvent.click(menu.getByRole("button", { name: "My player card" }));
  expect(onMyCard).toHaveBeenCalled();
});
