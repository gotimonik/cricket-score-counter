import React from "react";
import { useTranslation } from "react-i18next";
import type { ScoreStateWirePayload } from "../../utils/scoreStateWire";
import { OVERLAY_PREVIEW_READY, type OverlayScenePayload } from "../../utils/streamOverlay";
import { OVERLAY_DEMO_MESSAGE, OVERLAY_TRIAL_MESSAGE } from "../streamOverlay/demo";
import VideoField from "../streamOverlay/VideoField";

interface Props {
  code: string;
  /** The overlay key, where it is known: tournament cards of a private tournament need it. */
  overlayKey?: string;
  /** Colours of the sponsors, from the control panel. */
  sponsorLook?: string;
  /** The match as viewers get it, with the design being tried. */
  payload: ScoreStateWirePayload;
  /** The card being tried; none: the score bar alone. */
  scene: OverlayScenePayload | null;
}

/** The real overlay in a frame, for the scorer's eyes only (/overlay/try/:code). */
const StreamPreview: React.FC<Props> = ({ code, overlayKey = "", sponsorLook = "", payload, scene }) => {
  const { t } = useTranslation();
  const frame = React.useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = React.useState(0);
  const post = React.useCallback((data: object) => frame.current?.contentWindow?.postMessage(data, window.location.origin), []);
  React.useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && (e.data as { type?: string } | null)?.type === OVERLAY_PREVIEW_READY) setReady((n) => n + 1);
    };
    // Its own window: the floating control panel is another document.
    const home = frame.current?.ownerDocument.defaultView ?? window;
    home.addEventListener("message", listen);
    return () => home.removeEventListener("message", listen);
  }, []);
  React.useEffect(() => {
    if (ready) post({ type: OVERLAY_TRIAL_MESSAGE, payload });
  }, [ready, payload, post]);
  React.useEffect(() => {
    if (ready) post({ type: OVERLAY_DEMO_MESSAGE, ...(scene ? { scene } : {}) });
  }, [ready, scene, post]);
  return (
    // Never more than a third of the screen's height: the list below needs room.
    // Plain styles: MUI's don't arrive in the floating control panel.
    <div style={{ position: "relative", overflow: "hidden", width: "min(100%, calc(34vh * 16 / 9))", aspectRatio: "16 / 9", margin: "0 auto", borderRadius: 10, background: "#274b6d" }}>
      <VideoField />
      <iframe
        ref={frame}
        src={`${window.location.origin}/overlay/try/${encodeURIComponent(code)}?${new URLSearchParams({ ...(overlayKey ? { key: overlayKey } : {}), ...(sponsorLook ? { sponsors: sponsorLook } : {}) })}`}
        title={t("Preview of the stream")}
        tabIndex={-1}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent", pointerEvents: "none", opacity: ready ? 1 : 0, transition: "opacity 300ms", colorScheme: "normal" }}
      />
    </div>
  );
};

export default StreamPreview;
