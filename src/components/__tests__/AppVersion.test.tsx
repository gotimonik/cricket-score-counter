import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import "../../i18n";
import AppVersion from "../AppVersion";

jest.mock("@capacitor/app", () => ({ App: { getInfo: jest.fn() } }));
jest.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: jest.fn(), getPlatform: jest.fn(() => "web") } }));

const getInfo = CapacitorApp.getInfo as jest.Mock;
const isNative = Capacitor.isNativePlatform as jest.Mock;

beforeEach(() => getInfo.mockReset());

test("the app shows the version that is installed", async () => {
  isNative.mockReturnValue(true);
  getInfo.mockResolvedValue({ version: "1.1.44", build: "44" });
  render(<AppVersion />);
  expect(await screen.findByText("Version 1.1.44")).toBeInTheDocument();
});

test("the website shows nothing", () => {
  isNative.mockReturnValue(false);
  const { container } = render(<AppVersion />);
  expect(container).toBeEmptyDOMElement();
  expect(getInfo).not.toHaveBeenCalled();
});
