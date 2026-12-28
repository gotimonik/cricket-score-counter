import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import AuthService from "../../../services/AuthService";
import * as push from "../../../utils/push";
import PushOffer from "../PushOffer";
import PushWelcome from "../PushWelcome";

let mockPath = "/login";
jest.mock("react-router-dom", () => ({ useLocation: () => ({ pathname: mockPath }) }), { virtual: true });

const both = () => <><PushWelcome /><PushOffer /></>;
let signedIn = false;
let enable: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  mockPath = "/login";
  signedIn = false;
  jest.spyOn(AuthService, "isLoggedIn").mockImplementation(() => signedIn);
  jest.spyOn(push, "pushState").mockResolvedValue("prompt");
  enable = jest.spyOn(push, "enablePush").mockResolvedValue("granted");
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});
const wait = () => act(async () => { jest.advanceTimersByTime(2_000); });
const sign = (on: boolean) => act(async () => { signedIn = on; window.dispatchEvent(new Event("auth-session-changed")); });
const popup = () => screen.queryByRole("dialog");

test("comes after signing in, once the sign-in page is left, and asks the phone only after Turn on", async () => {
  const { rerender } = render(both());
  await sign(true);
  await wait();
  expect(popup()).toBeNull();
  mockPath = "/create-game";
  rerender(both());
  await wait();
  expect(popup()).toBeNull();
  mockPath = "/";
  rerender(both());
  await wait();
  expect(popup()).toBeInTheDocument();
  expect(enable).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
  await wait();
  expect(enable).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(popup()).toBeNull());
  // The card on the home page below went with it.
  expect(screen.queryByText("Get your figures on your phone")).toBeNull();
});

test("Not now: gone, also at the next sign-in, and the card too", async () => {
  mockPath = "/";
  render(both());
  await sign(true);
  await wait();
  const back = new Event("app:back", { cancelable: true });
  act(() => void window.dispatchEvent(back));
  expect(back.defaultPrevented).toBe(true);
  await wait();
  expect(screen.queryByText("Get your figures on your phone")).toBeNull();
  await sign(false);
  await sign(true);
  await wait();
  expect(popup()).toBeNull();
  expect(enable).not.toHaveBeenCalled();
});

test("not for people already signed in, nor where the phone was asked before", async () => {
  mockPath = "/";
  signedIn = true;
  const { unmount } = render(<PushWelcome />);
  await sign(true);
  await wait();
  expect(popup()).toBeNull();
  unmount();
  signedIn = false;
  jest.spyOn(push, "pushState").mockResolvedValue("denied");
  render(<PushWelcome />);
  await sign(true);
  await wait();
  expect(popup()).toBeNull();
});

test("waits while someone is typing", async () => {
  mockPath = "/me";
  render(<><PushWelcome /><input aria-label="name" /></>);
  const field = screen.getByLabelText("name");
  act(() => field.focus());
  await sign(true);
  await wait();
  expect(popup()).toBeNull();
  act(() => field.blur());
  await wait();
  expect(popup()).toBeInTheDocument();
});
