import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

/*
 * Android 15 and newer draw the app behind the phone's own bars. The page
 * can't measure them itself, so the app tells it (ScreenEdgesPlugin.java) and
 * global.css keeps that room clear (--app-safe-top, --app-safe-bottom).
 */
type Edges = { top: number; bottom: number };
const ScreenEdges = registerPlugin<{
  get(): Promise<Edges>;
  refresh(): Promise<void>;
  addListener(event: "change", listener: (edges: Edges) => void): Promise<PluginListenerHandle>;
}>("ScreenEdges");

const available = () => Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("ScreenEdges");

const apply = ({ top, bottom }: Edges) => {
  const style = document.documentElement.style;
  style.setProperty("--phone-top", `${Math.max(0, top || 0)}px`);
  style.setProperty("--phone-bottom", `${Math.max(0, bottom || 0)}px`);
};

export const followScreenEdges = async (): Promise<void> => {
  if (!available()) return;
  try {
    await ScreenEdges.addListener("change", apply);
    apply(await ScreenEdges.get());
  } catch (error) {
    console.log("Screen edges not known", error);
  }
};

/** After an ad banner was added, so that it moves above the phone's buttons. */
export const refreshScreenEdges = (): void => {
  if (available()) ScreenEdges.refresh().catch(() => undefined);
};
