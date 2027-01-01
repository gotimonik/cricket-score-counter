import "@testing-library/jest-dom";
import React, { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import { fetchPage, loadPagesQuietly, page } from "../pageLoading";

const code = (text: string) => ({ default: () => <p>{text}</p> });
const flush = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

test("a page that is here already is drawn at once, without the loading picture", async () => {
  const load = jest.fn(() => Promise.resolve(code("scorecard")));
  const Page = page(load);
  await fetchPage(load);
  render(<Suspense fallback={<p>loading</p>}><Page /></Suspense>);
  expect(screen.getByText("scorecard")).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
});

test("a page that isn't shows the loading picture first", async () => {
  const Page = page(() => Promise.resolve(code("teams")));
  render(<Suspense fallback={<p>loading</p>}><Page /></Suspense>);
  expect(screen.getByText("loading")).toBeInTheDocument();
  expect(await screen.findByText("teams")).toBeInTheDocument();
});

describe("the other pages", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    Object.defineProperty(document, "readyState", { configurable: true, value: "complete" });
  });
  afterEach(() => {
    jest.useRealTimers();
    delete (navigator as any).connection;
  });

  test("come one at a time, and one that fails doesn't stop the rest", async () => {
    const pages = [jest.fn(() => Promise.reject(new Error("offline"))), jest.fn(() => Promise.resolve(code("b")))];
    loadPagesQuietly(pages);
    expect(pages[0]).not.toHaveBeenCalled();
    await flush(2600);
    expect(pages[0]).toHaveBeenCalledTimes(1);
    expect(pages[1]).not.toHaveBeenCalled();
    await flush(300);
    expect(pages[1]).toHaveBeenCalledTimes(1);
  });

  test("wait while someone is tapping", async () => {
    const load = jest.fn(() => Promise.resolve(code("c")));
    loadPagesQuietly([load]);
    await flush(2000);
    window.dispatchEvent(new Event("pointerdown"));
    await flush(600);
    expect(load).not.toHaveBeenCalled();
    await flush(1500);
    expect(load).toHaveBeenCalledTimes(1);
  });

  test("don't come when the phone saves data, or after stopping", async () => {
    (navigator as any).connection = { saveData: true };
    const saver = jest.fn(() => Promise.resolve(code("d")));
    loadPagesQuietly([saver]);
    (navigator as any).connection = undefined;
    const stopped = jest.fn(() => Promise.resolve(code("e")));
    loadPagesQuietly([stopped])();
    await flush(10000);
    expect(saver).not.toHaveBeenCalled();
    expect(stopped).not.toHaveBeenCalled();
  });
});
