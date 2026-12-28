import React from "react";
import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";

let mockSlug: string | undefined;
jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
    Navigate: () => null,
    useNavigate: () => jest.fn(),
    useParams: () => ({ slug: mockSlug }),
  }),
  { virtual: true },
);
jest.mock("../MetaHelmet", () => () => null);
jest.mock("../ContentPageShell", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  contentHeading: {},
  contentSubheading: {},
  contentText: {},
}));
jest.mock("../RelatedGuideLinks", () => () => null);
// It scrolls its list, which the test browser cannot do.
jest.mock("../grounds/GroundPicker", () => () => null);
jest.mock("../grounds/StadiumViewer", () => ({ ground }: { ground: { shortName: string } }) => <div>the stadium tour of {ground.shortName}</div>);
jest.mock("../grounds/Ground3DViewer", () => () => <div>the fielding view</div>);

// eslint-disable-next-line import/first
import CricketGroundsPage from "../CricketGroundsPage";

test("Ahmedabad opens on the stadium tour and switches to the fielding positions", () => {
  mockSlug = "narendra-modi-stadium";
  render(<CricketGroundsPage />);
  expect(screen.getByText("the stadium tour of Ahmedabad")).toBeInTheDocument();
  expect(screen.queryByText("the fielding view")).not.toBeInTheDocument();
  expect(screen.getByText("Field setting")).not.toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Fielding positions" }));
  expect(screen.getByText("the fielding view")).toBeInTheDocument();
  expect(screen.queryByText(/the stadium tour/)).not.toBeInTheDocument();
  expect(screen.getByText("Field setting")).toBeVisible();
});

test("every other ground has a tour of its own", () => {
  mockSlug = "lords";
  render(<CricketGroundsPage />);
  expect(screen.getByText("the stadium tour of Lord's")).toBeInTheDocument();
  expect(screen.queryByText("the fielding view")).not.toBeInTheDocument();
});
