import { Capacitor } from "@capacitor/core";

/**
 * True only inside the native iOS app. Use it to hide anything App Review
 * would reject that is fine on the website or Android: SMS
 * login, links or promos for other app stores, and unmoderated text from
 * other users.
 *
 * Safe to branch rendering on: index.tsx renders the iOS app from scratch
 * instead of hydrating the prerendered web HTML, so iOS-only markup can't
 * cause hydration mismatches.
 */
export const IS_IOS_APP = Capacitor.getPlatform() === "ios";

/**
 * True on a desktop/laptop web browser: not the native app, not a phone or
 * tablet browser (including iPads that report themselves as a Mac), and a
 * mouse/trackpad as the main pointer. The live-stream overlay tools (overlay
 * link, placement editor, "Show on stream") are desktop-only, since
 * streaming software like OBS runs on a computer.
 *
 * Only call it after mount (event handlers, dialogs, menus): the prerendered
 * HTML has no window to check.
 */
export const isDesktopWeb = (): boolean => {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (Capacitor.isNativePlatform()) return false;
  const ua = navigator.userAgent || "";
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua);
  const touchMac = /Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
  if (mobileUa || touchMac) return false;
  const finePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  return finePointer;
};
