import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * "Go live from this phone" (Android app): a native camera screen that draws
 * the match's overlay page into the video and streams it to YouTube
 * (android/…/LiveStreamActivity.java). The stream key is typed on that
 * screen and never passes through the web app.
 */
const LiveStream = registerPlugin<{ open(options: { overlayUrl: string }): Promise<void> }>("LiveStream");

/** False on the web, on iOS and in app versions from before the feature. */
export const canGoLiveFromPhone = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("LiveStream");

export const openGoLive = (overlayUrl: string): Promise<void> => LiveStream.open({ overlayUrl });

/**
 * Link for the phone that films: opens the camera page in the Android app.
 * It carries the match's private key, so that phone needs no sign-in, and
 * scoring stays on the phone that is scoring.
 */
export const cameraLinkFrom = (overlayUrl: string): string => {
  const url = new URL(overlayUrl);
  const key = url.searchParams.get("key") ?? "";
  return `${url.origin}${url.pathname.replace("/overlay/", "/camera/")}?key=${encodeURIComponent(key)}`;
};
