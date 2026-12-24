import "@testing-library/jest-dom";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import ScorersCard from "../ScorersCard";
import ScorerService from "../../../services/ScorerService";

const list = (scorers: unknown[]) => jest.spyOn(ScorerService, "list").mockResolvedValue({ scorers, inviteToken: "" } as never);
afterEach(() => {
  delete process.env.REACT_APP_NEW_APP_RELEASED;
});

test("the website offers inviting scorers only once the new apps are out", async () => {
  const service = list([]);
  const { container, unmount } = render(<ScorersCard tournamentId="t1" tournamentName="Cup" />);
  await waitFor(() => expect(service).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
  unmount();

  process.env.REACT_APP_NEW_APP_RELEASED = "true";
  render(<ScorersCard tournamentId="t1" tournamentName="Cup" />);
  expect(await screen.findByRole("button", { name: "Invite scorers" })).toBeInTheDocument();
});

test("people invited before can still be removed", async () => {
  list([{ userId: "u1", name: "Asha" }]);
  render(<ScorersCard tournamentId="t1" tournamentName="Cup" />);
  expect(await screen.findByRole("button", { name: "Remove Asha" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Invite scorers" })).toBeNull();
});
