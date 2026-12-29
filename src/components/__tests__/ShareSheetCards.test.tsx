import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ShareSheet from "../share/ShareSheet";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });

const props = { open: true, onClose: () => undefined, title: "Share live score", url: "https://example.com", tvGameId: "ABC123", part: "tv" as const };

test("Watch live with scorecard: the scorer gets a way to the cards, a viewer doesn't", () => {
  const onShowCards = jest.fn();
  const { rerender } = render(<ShareSheet {...props} onShowCards={onShowCards} />);
  fireEvent.click(screen.getByRole("button", { name: "Show on stream" }));
  expect(onShowCards).toHaveBeenCalledTimes(1);
  rerender(<ShareSheet {...props} />);
  expect(screen.getByText("Open TV view")).toBeInTheDocument();
  expect(screen.queryByText("Show on stream")).not.toBeInTheDocument();
});
