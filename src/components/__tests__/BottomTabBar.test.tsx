import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import BottomTabBar from "../BottomTabBar";

let mockPath = "/";
jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => <a href={to} {...rest}>{children}</a>,
    useLocation: () => ({ pathname: mockPath }),
  }),
  { virtual: true },
);
const at = (path: string) => {
  mockPath = path;
  return render(<BottomTabBar />);
};

test.each([
  ["/", "Home"],
  ["/explore/live", "Live"],
  ["/join-game/TABC234", "Live"],
  ["/tournaments/1", "Tournaments"],
  ["/t/1", "Tournaments"],
  ["/match-history", "Me"],
])("%s belongs to %s", (path, label) => {
  at(path);
  expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(label);
  expect(document.documentElement).toHaveAttribute("data-tabbar", "on");
});

test.each(["/create-game", "/score-here/1", "/login"])("%s has the whole screen", (path) => {
  at(path);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(document.documentElement).not.toHaveAttribute("data-tabbar");
});

test("out of the way while typing", () => {
  at("/looking");
  const bar = screen.getByRole("navigation");
  const field = document.body.appendChild(document.createElement("input"));
  fireEvent.focusIn(field);
  expect(bar).toHaveStyle({ visibility: "hidden" });
  fireEvent.focusOut(field);
  expect(bar).toHaveStyle({ visibility: "visible" });
  field.remove();
});
