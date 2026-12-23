import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import PageTitleWithBack from "../PageTitleWithBack";
import { setHeaderSlot } from "../../utils/headerSlot";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate, useLocation: () => ({ key: "default" }) }), { virtual: true });

afterEach(() => act(() => setHeaderSlot(null)));

test("wider screens: the title stays on the page", () => {
  const { container } = render(<PageTitleWithBack>My Teams</PageTitleWithBack>);
  expect(container).toContainElement(screen.getByRole("heading", { name: "My Teams" }));
});

test("phones: title and back button move into the top bar, once", () => {
  const bar = document.body.appendChild(document.createElement("div"));
  const { unmount } = render(<PageTitleWithBack fallbackTo="/explore">My Teams</PageTitleWithBack>);
  act(() => setHeaderSlot(bar));
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(bar).toContainElement(screen.getByRole("heading", { name: "My Teams" }));
  fireEvent.click(screen.getByRole("button", { name: "Go back" }));
  expect(mockNavigate).toHaveBeenCalledWith("/explore", { replace: true });
  unmount();
  expect(bar).toBeEmptyDOMElement();
  bar.remove();
});
