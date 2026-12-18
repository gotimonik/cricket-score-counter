import { AuthService } from "../AuthService";

const storageEvent = (key: string | null) => new StorageEvent("storage", { key });

test("subscribe ignores storage writes that aren't the sign-in", () => {
  const listener = jest.fn();
  const unsubscribe = AuthService.subscribe(listener);

  // e.g. the stream overlay preview (same-site iframe) caching the score
  window.dispatchEvent(storageEvent("cricket-overlay-score-state:ABC123"));
  expect(listener).not.toHaveBeenCalled();

  window.dispatchEvent(storageEvent("cricket-auth-token"));
  window.dispatchEvent(storageEvent("cricket-auth-user"));
  window.dispatchEvent(storageEvent(null)); // storage cleared
  expect(listener).toHaveBeenCalledTimes(3);

  unsubscribe();
  window.dispatchEvent(storageEvent("cricket-auth-token"));
  expect(listener).toHaveBeenCalledTimes(3);
});
