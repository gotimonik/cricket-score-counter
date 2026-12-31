import AuthService from "../AuthService";

const answer = (user: object) => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, headers: new Map(), json: async () => ({ user }) })) as unknown as typeof fetch;
};
const signIn = (user: object) => {
  localStorage.setItem("cricket-auth-token", "t");
  localStorage.setItem("cricket-auth-user", JSON.stringify(user));
};
beforeEach(() => localStorage.clear());

test("premium that started or ended is known at the next start; nothing is told when nothing changed", async () => {
  const told = jest.fn();
  const stop = AuthService.subscribe(told);
  signIn({ id: "1", name: "Asha", userType: "free", premiumUntil: "" });
  answer({ id: "1", name: "Asha", userType: "free", premiumUntil: "" });
  await AuthService.syncUserType();
  expect(told).not.toHaveBeenCalled();
  answer({ id: "1", name: "Asha", userType: "premium", premiumUntil: "" });
  await AuthService.syncUserType();
  expect(told).toHaveBeenCalledTimes(1);
  expect(AuthService.getUser().userType).toBe("premium");
  // An older server doesn't say.
  answer({ id: "1", name: "Asha" });
  await AuthService.syncUserType();
  expect(told).toHaveBeenCalledTimes(1);
  // Someone else signed in while waiting.
  answer({ id: "2", userType: "free", premiumUntil: "" });
  await AuthService.syncUserType();
  expect(AuthService.getUser().userType).toBe("premium");
  stop();
});

test("signed out: nothing is asked", async () => {
  answer({});
  await AuthService.syncUserType();
  expect(global.fetch).not.toHaveBeenCalled();
});
