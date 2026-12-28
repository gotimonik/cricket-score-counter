import "@testing-library/jest-dom";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import VideoPassDialog from "../VideoPassDialog";
import { startAdFree } from "../../utils/adFree";
import { hasPass, mayCreate, spendPass } from "../../utils/videoPass";

let mockPath = "/";
let mockNative = true;
const mockWatch = jest.fn();
const mockTournaments = jest.fn();
const mockAuctions = jest.fn();
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: mockPath }) }), { virtual: true });
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("../../hooks/useAdMob", () => ({ canUnlockWithVideo: () => mockNative, watchVideo: (cb: () => void) => mockWatch(cb) }));
jest.mock("../../services/TournamentService", () => ({ __esModule: true, default: { getTournaments: () => mockTournaments() } }));
jest.mock("../../services/AuctionService", () => ({ __esModule: true, default: { list: () => mockAuctions() } }));

beforeEach(() => {
  localStorage.clear();
  mockPath = "/";
  mockNative = true;
  mockWatch.mockReset();
  mockTournaments.mockReset().mockResolvedValue({ tournaments: [{ id: "1", myRole: "organizer" }] });
  mockAuctions.mockReset().mockResolvedValue({ mine: [{ practice: false }] });
});

const ask = async (kind: "tournament" | "auction" = "tournament") => {
  let answer!: Promise<boolean>;
  await act(async () => { answer = mayCreate(kind); });
  return answer;
};
const start = (kind: "tournament" | "auction" = "tournament") => {
  const done = jest.fn();
  void mayCreate(kind).then(done);
  return done;
};

test("free without asking: website, the first one, scorers, practice, no-ads time, server down", async () => {
  render(<VideoPassDialog />);
  mockNative = false;
  expect(await ask()).toBe(true);
  mockNative = true;
  mockTournaments.mockResolvedValue({ tournaments: [{ id: "1", myRole: "scorer" }] });
  expect(await ask()).toBe(true);
  mockAuctions.mockResolvedValue({ mine: [{ practice: true }] });
  expect(await ask("auction")).toBe(true);
  mockTournaments.mockRejectedValue(new Error("offline"));
  expect(await ask()).toBe(true);
  mockTournaments.mockResolvedValue({ tournaments: [{ id: "1" }] });
  startAdFree();
  expect(await ask()).toBe(true);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a watched video opens it, and counts until something was made", async () => {
  render(<VideoPassDialog />);
  const done = start();
  expect(await screen.findByText("Unlock a new tournament")).toBeInTheDocument();
  mockWatch.mockResolvedValueOnce("closed");
  fireEvent.click(screen.getByText("Watch the video"));
  expect(await screen.findByText(/closed before the end/)).toBeInTheDocument();
  expect(done).not.toHaveBeenCalled();

  mockWatch.mockImplementationOnce(async (cb: () => void) => { cb(); return "rewarded"; });
  fireEvent.click(screen.getByText("Watch the video"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(true));
  expect(await ask()).toBe(true);
  spendPass("tournament");
  expect(hasPass("tournament")).toBe(false);
  start();
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
});

test("no video to show: free; Not now or leaving the page: closed", async () => {
  const { rerender } = render(<VideoPassDialog />);
  let done = start("auction");
  expect(await screen.findByText("Unlock a new auction")).toBeInTheDocument();
  mockWatch.mockResolvedValue("none");
  fireEvent.click(screen.getByText("Watch the video"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(true));
  expect(hasPass("auction")).toBe(false);

  done = start("auction");
  await act(async () => undefined);
  fireEvent.click(screen.getByText("Not now"));
  await waitFor(() => expect(done).toHaveBeenCalledWith(false));

  done = start("auction");
  await act(async () => undefined);
  mockPath = "/explore";
  rerender(<VideoPassDialog />);
  await waitFor(() => expect(done).toHaveBeenCalledWith(false));
});
