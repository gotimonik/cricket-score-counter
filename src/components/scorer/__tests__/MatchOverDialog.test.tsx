import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import AuthService from "../../../services/AuthService";
import type { ScoreState } from "../../../types/cricket";
import * as rating from "../../../utils/askForRating";
import { saveCompletedMatch } from "../../../utils/completedMatches";
import MatchOverDialog from "../MatchOverDialog";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }), { virtual: true });
jest.mock("../../share/ShareSheet", () => ({ __esModule: true, default: ({ title, text }: { title: string; text: string }) => <div>{`${title}|${text}`}</div> }));

const finish = () =>
  saveCompletedMatch(
    {
      teams: ["Lions", "Tigers"],
      recentEventsByTeams: { Lions: { 0: [{ type: "run", value: 4 }] }, Tigers: { 0: [{ type: "wicket", value: 0 }] } },
    } as unknown as ScoreState,
    "Lions",
    { phoneOnly: true },
  );
let signedIn: jest.SpyInstance;
beforeEach(() => {
  localStorage.clear();
  mockNavigate.mockClear();
  signedIn = jest.spyOn(AuthService, "isLoggedIn").mockReturnValue(false);
});
afterEach(() => jest.restoreAllMocks());

test("the result, the scorecard and a way to keep it; the rating comes only when the scorer is done", () => {
  const ask = jest.spyOn(rating, "askForRatingAfter").mockImplementation(() => undefined);
  const match = finish();
  const onClose = jest.fn();
  render(<MatchOverDialog match={match} onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: match.resultText })).toHaveTextContent("4/0");
  expect(screen.getByRole("dialog")).toHaveTextContent("0/1");
  fireEvent.click(screen.getByRole("button", { name: "Sign in to keep it" }));
  expect(mockNavigate).toHaveBeenLastCalledWith("/signup", { state: { next_redirect: `/match-history?keep=${match.id}` } });
  expect(ask).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "See full scorecard" }));
  expect(mockNavigate).toHaveBeenLastCalledWith(`/match-history/${match.id}`);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("sharing says who won, and signed-in scorers aren't asked to sign in", () => {
  signedIn.mockReturnValue(true);
  const match = finish();
  render(<MatchOverDialog match={match} onClose={jest.fn()} />);
  expect(screen.queryByRole("button", { name: "Sign in to keep it" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Share result" }));
  expect(screen.getByText(`Share result|Lions vs Tigers: ${match.resultText}`)).toBeInTheDocument();
});
