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
