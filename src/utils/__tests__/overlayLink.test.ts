import { requestOverlayLink } from "../overlayLink";

// eslint-disable-next-line no-var
var mockLoggedIn = true;
// eslint-disable-next-line no-var
var mockRequest: jest.Mock;
jest.mock("../../services/AuthService", () => {
  mockRequest = jest.fn();
  return {
    AuthService: {
      isLoggedIn: () => mockLoggedIn,
      request: (...args: unknown[]) => mockRequest(...args),
    },
  };
});

beforeEach(() => {
  mockLoggedIn = true;
  mockRequest.mockReset();
});

test("signed out: asks to sign in without calling the server", async () => {
  mockLoggedIn = false;
  expect(await requestOverlayLink("ABC123")).toEqual({ status: "login" });
  expect(mockRequest).not.toHaveBeenCalled();
});

test("the scorer gets a link with the private key", async () => {
  mockRequest.mockResolvedValue({ key: "k3y" });
  const result = await requestOverlayLink("ABC123");
  expect(mockRequest).toHaveBeenCalledWith("/live/ABC123/overlay-key", { method: "POST" });
  expect(result).toEqual({ status: "ready", url: `${window.location.origin}/overlay/ABC123?key=k3y` });
});

test("someone else is told who can get the link", async () => {
  mockRequest.mockRejectedValue(new Error("Only the person scoring this match, signed in with the same account, or the tournament organizer can get its overlay link."));
  expect((await requestOverlayLink("ABC123")).status).toBe("denied");
  mockRequest.mockRejectedValue(new Error("Unauthorized"));
  expect((await requestOverlayLink("ABC123")).status).toBe("login");
  mockRequest.mockRejectedValue(new Error("Unable to reach server."));
  expect((await requestOverlayLink("ABC123")).status).toBe("error");
});
