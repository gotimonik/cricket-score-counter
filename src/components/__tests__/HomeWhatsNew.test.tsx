import "@testing-library/jest-dom";
import React from "react";
import { render, screen } from "@testing-library/react";
import HomeWhatsNew, { HomeNewLine, LIVE_STREAMING_ID } from "../home/HomeWhatsNew";

let mockHash = "";
jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => <a href={to} {...rest}>{children}</a>,
    useLocation: () => ({ hash: mockHash, key: "k" }),
  }),
  { virtual: true },
);

test("the newest feature is first in the list and in the line at the top", () => {
  render(<><HomeNewLine /><HomeWhatsNew /></>);
  const links = screen.getAllByRole("link");
  expect(links[0]).toHaveAttribute("href", "/auction");
  expect(links[1]).toHaveAttribute("href", "/auction");
  expect(links.length).toBeLessThanOrEqual(8);
});

test("a link to a section of the page scrolls there", () => {
  jest.useFakeTimers();
  mockHash = `#${LIVE_STREAMING_ID}`;
  const scroll = jest.fn();
  render(<><HomeWhatsNew /><div id={LIVE_STREAMING_ID} ref={(el) => { if (el) el.scrollIntoView = scroll; }} /></>);
  jest.runAllTimers();
  jest.useRealTimers();
  expect(scroll).toHaveBeenCalled();
});
