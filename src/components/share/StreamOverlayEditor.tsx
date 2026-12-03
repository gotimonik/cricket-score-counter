import React from "react";
import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { CheckRounded, CloseRounded, ContentCopyRounded, OpenWithRounded } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { copyText } from "../../utils/share";
import {
  OVERLAY_PREVIEW_MESSAGE,
  OVERLAY_PREVIEW_READY,
  type OverlayOptions,
} from "../../utils/streamOverlay";

/**
 * "Adjust position & size" for the live-stream overlay.
 *
 * Shows the real overlay page (/overlay/:id?preview=1) in an iframe on top of
 * a stand-in video frame. The user drags anywhere on the frame to move the
 * score bar and picks size / theme; each change is posted to the iframe so
 * the bar moves instantly. The result is a link with ?x=&y=&scale=..., so the
 * placement works in any streaming app, including phone apps where nobody
 * can click inside an overlay.
 */

type Frame = "landscape" | "portrait";

const PRESETS: { label: string; x: number; y: number }[] = [
  { label: "Top left", x: 0, y: 0 },
  { label: "Top", x: 50, y: 0 },
  { label: "Top right", x: 100, y: 0 },
  { label: "Bottom left", x: 0, y: 100 },
  { label: "Bottom", x: 50, y: 100 },
  { label: "Bottom right", x: 100, y: 100 },
];

const round = (n: number) => Math.round(n);

export const buildOverlayUrl = (
  baseUrl: string,
  s: { x: number; y: number; scale: number; light: boolean; players: boolean; balls: boolean; anim?: boolean },
) => {
  const url = new URL(baseUrl);
  // Keep the private overlay key; replace every other option.
  const key = url.searchParams.get("key");
  url.search = "";
  if (key) url.searchParams.set("key", key);
  url.searchParams.set("x", String(round(s.x)));
  url.searchParams.set("y", String(round(s.y)));
  if (Math.abs(s.scale - 1) > 0.001) url.searchParams.set("scale", s.scale.toFixed(2).replace(/0$/, ""));
  if (s.light) url.searchParams.set("theme", "light");
  if (!s.players) url.searchParams.set("players", "0");
  if (!s.balls) url.searchParams.set("balls", "0");
  if (s.anim === false) url.searchParams.set("anim", "0");
  return url.toString();
};

interface Props {
  open: boolean;
  onClose: () => void;
  /** Public overlay link, e.g. https://www.cricket-score-counter.com/overlay/ABC123 */
  overlayUrl: string;
}

const StreamOverlayEditor: React.FC<Props> = ({ open, onClose, overlayUrl }) => {
  const { t } = useTranslation();
  const fullScreen = useMediaQuery("(max-width:600px)");
  const [frame, setFrame] = React.useState<Frame>("landscape");
  const [x, setX] = React.useState(50);
  const [y, setY] = React.useState(100);
  const [scale, setScale] = React.useState(1);
  const [light, setLight] = React.useState(false);
  const [players, setPlayers] = React.useState(true);
  const [balls, setBalls] = React.useState(true);
  const [anim, setAnim] = React.useState(true);
  const [copied, setCopied] = React.useState(false);
  const [copyFailed, setCopyFailed] = React.useState(false);
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const draggingRef = React.useRef(false);

  // The iframe loads this app's own /overlay page (works on the web and
  // inside the native app's web view); the copied link is the public one.
  const previewSrc = React.useMemo(() => {
    try {
      const parsed = new URL(overlayUrl);
      const key = parsed.searchParams.get("key");
      return `${parsed.pathname}?preview=1${key ? `&key=${encodeURIComponent(key)}` : ""}`;
    } catch {
      return "";
    }
  }, [overlayUrl]);

  const settings: Partial<OverlayOptions> = React.useMemo(
    () => ({ x, y, scale, light, players, balls, anim, top: false, layout: "auto" }),
    [x, y, scale, light, players, balls, anim],
  );

  const send = React.useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: OVERLAY_PREVIEW_MESSAGE, settings },
      window.location.origin,
    );
  }, [settings]);

  React.useEffect(() => {
    send();
  }, [send]);

  // The overlay says when it's ready to listen; send the current settings.
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if ((event.data as { type?: string } | null)?.type === OVERLAY_PREVIEW_READY) send();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  React.useEffect(() => {
    if (!open) {
      setCopied(false);
      setCopyFailed(false);
    }
  }, [open]);

  const placeAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * 100;
    const py = ((event.clientY - rect.top) / rect.height) * 100;
    setX(Math.min(100, Math.max(0, px)));
    setY(Math.min(100, Math.max(0, py)));
  };

  const finalUrl = buildOverlayUrl(overlayUrl, { x, y, scale, light, players, balls, anim });

  const copy = async () => {
    const ok = await copyText(finalUrl);
    setCopied(ok);
    setCopyFailed(!ok);
    if (ok) window.setTimeout(() => setCopied(false), 1800);
  };

  const toggleSx = { textTransform: "none", fontWeight: 800, px: 1.5 } as const;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      fullScreen={fullScreen}
      PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 4, overflow: "hidden" } }}
    >
      <DialogTitle sx={{ fontWeight: 900, pr: 6 }}>
        {t("Adjust stream overlay")}
        <IconButton onClick={onClose} aria-label={t("Close")} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "8px !important", pb: 2.5, bgcolor: "#f3f6f8" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.25 }}>
          <Typography sx={{ display: "flex", alignItems: "center", gap: 0.75, fontWeight: 700, fontSize: 13.5, color: "#3d4b5a !important" }}>
            <OpenWithRounded sx={{ fontSize: 18 }} />
            {t("Drag on the video to move the score bar")}
          </Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={frame}
            onChange={(_, v: Frame | null) => v && setFrame(v)}
            aria-label={t("Preview frame")}
          >
            <ToggleButton value="landscape" sx={toggleSx} data-ga-click="overlay_editor_frame_landscape">
              {t("Landscape 16:9")}
            </ToggleButton>
            <ToggleButton value="portrait" sx={toggleSx} data-ga-click="overlay_editor_frame_portrait">
              {t("Phone 9:16")}
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>

        {/* Stand-in video frame with the real overlay on top */}
        <Box
          sx={{
            position: "relative",
            mx: "auto",
            borderRadius: 2,
            overflow: "hidden",
            boxShadow: "0 10px 26px rgba(8,26,56,0.25)",
            background:
              "linear-gradient(180deg, #8fbbd9 0%, #b5d3e6 42%, #4f8a3c 42.5%, #3a6b2c 100%)",
            ...(frame === "landscape"
              ? { width: "100%", aspectRatio: "16 / 9" }
              : { height: { xs: "52vh", sm: "56vh" }, aspectRatio: "9 / 16", maxWidth: "100%" }),
          }}
        >
          {/* pitch, so the frame reads as a cricket video */}
          <Box sx={{ position: "absolute", left: "47%", top: "30%", width: "6%", height: "48%", borderRadius: 1, background: "#c9a96b" }} />
          {previewSrc && (
            <iframe
              key={frame}
              ref={iframeRef}
              title={t("Overlay preview")}
              src={previewSrc}
              onLoad={send}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "transparent", pointerEvents: "none" }}
            />
          )}
          <Box
            role="application"
            aria-label={t("Drag to move the score bar")}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              placeAt(e);
            }}
            onPointerMove={(e) => draggingRef.current && placeAt(e)}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
            }}
            sx={{ position: "absolute", inset: 0, cursor: "grab", touchAction: "none", "&:active": { cursor: "grabbing" } }}
          />
        </Box>

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1.5, justifyContent: "center" }}>
          {PRESETS.map((p) => (
            <Button
              key={p.label}
              size="small"
              variant={x === p.x && y === p.y ? "contained" : "outlined"}
              disableElevation
              onClick={() => {
                setX(p.x);
                setY(p.y);
              }}
              sx={{ borderRadius: 99, textTransform: "none", fontWeight: 800 }}
            >
              {t(p.label)}
            </Button>
          ))}
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr auto" }, gap: { xs: 1, sm: 3 }, alignItems: "center", mt: 2 }}>
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0c3558 !important" }}>
              {t("Size")} · {Math.round(scale * 100)}%
            </Typography>
            <Slider
              value={scale}
              min={0.6}
              max={1.6}
              step={0.05}
              onChange={(_, v) => setScale(v as number)}
              aria-label={t("Size")}
            />
          </Box>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            <ToggleButtonGroup size="small" exclusive value={light ? "light" : "dark"} onChange={(_, v) => v && setLight(v === "light")}>
              <ToggleButton value="dark" sx={toggleSx}>{t("Dark")}</ToggleButton>
              <ToggleButton value="light" sx={toggleSx}>{t("Light")}</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButton size="small" value="players" selected={players} onChange={() => setPlayers((v) => !v)} sx={toggleSx}>
              {t("Players")}
            </ToggleButton>
            <ToggleButton size="small" value="balls" selected={balls} onChange={() => setBalls((v) => !v)} sx={toggleSx}>
              {t("Last balls")}
            </ToggleButton>
            <ToggleButton size="small" value="anim" selected={anim} onChange={() => setAnim((v) => !v)} sx={toggleSx}>
              {t("Animations")}
            </ToggleButton>
          </Box>
        </Box>

        <Box
          sx={{
            mt: 2,
            display: "flex",
            alignItems: "center",
            gap: 1,
            pl: 1.5,
            pr: 0.75,
            py: 0.75,
            borderRadius: 2.5,
            background: "#fff",
            border: "1px solid rgba(12,53,88,0.12)",
          }}
        >
          <Typography
            sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 13, color: "#0c3558 !important", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", userSelect: "all" }}
          >
            {finalUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/key=[^&]*/, "key=••••••")}
          </Typography>
          <Button
            data-ga-click="copy_custom_overlay_link"
            onClick={copy}
            size="small"
            variant="contained"
            disableElevation
            startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
            sx={{ flex: "none", borderRadius: 99, fontWeight: 800, px: 1.5 }}
          >
            {copied ? t("Copied") : t("Copy link")}
          </Button>
        </Box>
        <Typography sx={{ mt: 1, textAlign: "center", fontWeight: 600, fontSize: 12.5, color: "#6b7785 !important" }}>
          {copyFailed
            ? t("Couldn't copy. Long-press the link above to copy it.")
            : t("Paste this link as a Browser source. The bar keeps this spot and size on any screen.")}
        </Typography>
      </DialogContent>
    </Dialog>
  );
};

export default StreamOverlayEditor;
