import { Capacitor, registerPlugin } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import AuthService from "../services/AuthService";

/**
 * Phone notifications in the iOS and Android apps. The website only has the
 * bell. The token is stored so signing out can take this phone off the account.
 */
const TOKEN_KEY = "cricket-push-token";

/** Android only: is this build connected to Firebase? Without it, registering crashes the app. */
const PushSetup = registerPlugin<{ isReady(): Promise<{ ready: boolean }> }>("PushSetup");

const isReady = async (): Promise<boolean> => {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("PushNotifications")) return false;
  if (Capacitor.getPlatform() !== "android") return true;
  if (!Capacitor.isPluginAvailable("PushSetup")) return false;
  return (await PushSetup.isReady()).ready;
};

export type PushState = "unsupported" | "granted" | "denied" | "prompt";

export const pushState = async (): Promise<PushState> => {
  try {
    if (!(await isReady())) return "unsupported";
    const { receive } = await PushNotifications.checkPermissions();
    return receive === "granted" || receive === "denied" ? receive : "prompt";
  } catch {
    return "unsupported";
  }
};

const register = async () => {
  if (Capacitor.getPlatform() === "android") {
    await PushNotifications.createChannel({
      id: "match_alerts",
      name: "Match alerts",
      description: "What you follow, your figures and reminders",
      importance: 4,
      visibility: 1,
    });
  }
  // The token arrives in the "registration" event (PushHandler).
  await PushNotifications.register();
};

/** On app start or sign-in: register again, but never ask. */
export const refreshPush = async (): Promise<void> => {
  try {
    if (AuthService.isLoggedIn() && (await pushState()) === "granted") await register();
  } catch (error) {
    console.error("Push registration failed:", error);
  }
};

/** After a follow, or from the settings: asks once, then registers. */
export const enablePush = async (): Promise<PushState> => {
  let state = await pushState();
  try {
    if (state === "prompt") {
      const { receive } = await PushNotifications.requestPermissions();
      state = receive === "granted" ? "granted" : "denied";
    }
    if (state === "granted") await register();
  } catch (error) {
    console.error("Push registration failed:", error);
  }
  return state;
};

export const savePushToken = async (token: string): Promise<void> => {
  if (!token || !AuthService.isLoggedIn()) return;
  await AuthService.request("/me/devices", {
    method: "POST",
    body: JSON.stringify({ token, platform: Capacitor.getPlatform(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  });
  localStorage.setItem(TOKEN_KEY, token);
};

/** In-app path of a tapped notification, or "" when it isn't one of ours. */
export const linkOf = (data: unknown): string => {
  const link = (data as { link?: unknown } | null | undefined)?.link;
  return typeof link === "string" && /^\/(?![/\\])/.test(link) ? link : "";
};
