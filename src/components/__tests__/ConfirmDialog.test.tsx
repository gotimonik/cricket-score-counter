import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ConfirmDialog from "../ConfirmDialog";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));

test("it stays open, waits and can't be pressed twice or closed until the work is done", async () => {
  let done!: () => void;
  const onConfirm = jest.fn(() => new Promise<void>((resolve) => { done = resolve; }));
  const onClose = jest.fn();
  render(<ConfirmDialog open title="Delete tournament?" confirmText="Delete" onConfirm={onConfirm} onClose={onClose} />);
  const button = screen.getByText("Delete");
  fireEvent.click(button);
  fireEvent.click(button);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("progressbar")).toBeInTheDocument();
  expect(screen.getByText("Cancel")).toBeDisabled();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => done());
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(button).toBeEnabled();
});

test("nothing to wait for: no spinner", () => {
  const onConfirm = jest.fn();
  render(<ConfirmDialog open confirmText="Leave" onConfirm={onConfirm} onClose={jest.fn()} />);
  fireEvent.click(screen.getByText("Leave"));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
});
