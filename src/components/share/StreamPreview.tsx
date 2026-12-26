import React from "react";
import { Box } from "@mui/material";
import { useTranslation } from "react-i18next";
import type { ScoreStateWirePayload } from "../../utils/scoreStateWire";
import { OVERLAY_PREVIEW_READY, type OverlayScenePayload } from "../../utils/streamOverlay";
import { OVERLAY_DEMO_MESSAGE, OVERLAY_TRIAL_MESSAGE } from "../streamOverlay/demo";
import VideoField from "../streamOverlay/VideoField";

interface Props {
  code: string;
  /** The match as viewers get it, with the design being tried. */
  payload: ScoreStateWirePayload;
  /** The card being tried; none: the score bar alone. */
  scene: OverlayScenePayload | null;
}

/** The real overlay in a frame, for the scorer's eyes only (/overlay/try/:code). */
const StreamPreview: React.FC<Props> = ({ code, payload, scene }) => {
  const { t } = useTranslation();
  const frame = React.useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = React.useState(0);
  const post = React.useCallback((data: object) => frame.current?.contentWindow?.postMessage(data, window.location.origin), []);
  React.useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && (e.data as { type?: string } | null)?.type === OVERLAY_PREVIEW_READY) setReady((n) => n + 1);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);
  React.useEffect(() => {
    if (ready) post({ type: OVERLAY_TRIAL_MESSAGE, payload });
  }, [ready, payload, post]);
  React.useEffect(() => {
    if (ready) post({ type: OVERLAY_DEMO_MESSAGE, ...(scene ? { scene } : {}) });
  }, [ready, scene, post]);
  return (
    // Never more than a third of the screen's height: the list below needs room.
    <Box sx={{ position: "relative", overflow: "hidden", width: "min(100%, calc(34vh * 16 / 9))", aspectRatio: "16 / 9", mx: "auto", borderRadius: "10px", background: "#274b6d" }}>
      <VideoField />
      <Box
        ref={frame}
        component="iframe"
        src={`/overlay/try/${encodeURIComponent(code)}`}
        title={t("Preview of the stream")}
        tabIndex={-1}
        sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent", pointerEvents: "none", opacity: ready ? 1 : 0, transition: "opacity 300ms", colorScheme: "normal" }}
      />
    </Box>
  );
};

export default StreamPreview;
