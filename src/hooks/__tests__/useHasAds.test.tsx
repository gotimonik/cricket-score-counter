import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen } from "@testing-library/react";
import { savedPageIsReady, savedPageStarts, useHasAds } from "../useHasAds";
import { startAdFree } from "../../utils/adFree";

const Ads = () => <p>{useHasAds("/learn") ? "ads" : "no ads"}</p>;

afterEach(() => localStorage.clear());

test("no ads from the first drawing, without a saved page", () => {
  startAdFree();
  render(<Ads />);
  expect(screen.getByText("no ads")).toBeInTheDocument();
});

test("on a saved page the ads' place goes only when React has taken the page over", () => {
  startAdFree();
  savedPageStarts();
  render(<Ads />);
  expect(screen.getByText("ads")).toBeInTheDocument();
  act(() => savedPageIsReady());
  expect(screen.getByText("no ads")).toBeInTheDocument();
});
