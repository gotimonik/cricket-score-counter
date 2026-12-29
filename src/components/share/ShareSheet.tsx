import React from "react";
import { Capacitor } from "@capacitor/core";
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Checkbox,
  FormControlLabel,
  IconButton,
  Typography,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import {
  CheckRounded,
  ImageRounded,
  KeyboardRounded,
  VideocamRounded,
  CloseRounded,
  ContentCopyRounded,
  DownloadRounded,
  Instagram,
  IosShareRounded,
  LinkRounded,
  LiveTvRounded,
  OpenWithRounded,
  TvRounded,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import { APP_URL } from "../../utils/constant";
import { useTranslation } from "react-i18next";
import { canShareNatively, copyText, shareNative } from "../../utils/share";
import StreamOverlayEditor from "./StreamOverlayEditor";
import { requestChannelLink, requestOverlayLink, type OverlayLinkResult } from "../../utils/overlayLink";
import { hasNewAppFeatures } from "../../utils/platform";
import { cameraLinkFrom, canGoLiveFromPhone, openGoLive, panelLinkFrom } from "../../utils/liveStream";
import QrCode from "./QrCode";
import ThumbnailDialog from "./ThumbnailDialog";
import { AuthService } from "../../services/AuthService";

/** One part of the sheet, opened by itself from the match's Options menu. */
export type SharePart = "tv" | "overlay" | "camera";

export interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  /** Sheet heading, e.g. "Share profile". */
  title: string;
  url: string;
  /** Message that goes with the link (also used as the image caption). */
  text?: string;
  /** Builds the story image (1080x1920). Omit for link-only sharing. */
  makeImage?: () => Promise<Blob>;
  /**
   * Shape of the generated image, for the preview box. Defaults to a 9:16
   * story; landscape images (e.g. certificates) pass their own ratio so the
   * preview shows the whole image instead of cropping its sides.
   */
  imageAspect?: { w: number; h: number };
  /** File name for the saved / shared image. */
  fileName?: string;
  /**
   * Live matches: the match code, to offer a private link to the /overlay
   * scorebug ("Show score on your live stream", for OBS / Streamlabs / Prism
   * browser sources). The server only gives the link to the account scoring
   * the match or the tournament organizer; desktop browsers only.
   */
  streamOverlayGameId?: string;
  /**
   * Match code: offers the public TV view (/tv/<code>), the broadcast look
   * full screen, for anyone watching (any match, no sign-in).
   */
  tvGameId?: string;
  /** Team names, batting side first, for the YouTube thumbnail. */
  teams?: string[];
  /** Opened on the scoring screen: this phone keeps scoring, another one films. */
  scoringHere?: boolean;
  /** Scoring screen: opens "Show on stream", to put cards on the TV view. */
  onShowCards?: () => void;
  /** Show only this part. */
  part?: SharePart;
}

const optionSx = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: 1.5,
  px: 1.75,
  py: 1.4,
  borderRadius: 2.5,
  textAlign: "left",
  justifyContent: "flex-start",
  border: "1px solid rgba(12,53,88,0.12)",
  background: "#fff",
  "&:hover": { background: "#f6f9fb" },
} as const;

const OptionIcon: React.FC<{ children: React.ReactNode; bg: string }> = ({ children, bg }) => (
  <Box sx={{ width: 42, height: 42, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: bg, flex: "none" }}>
    {children}
  </Box>
);

/** Accept public YouTube watch, live, shorts and youtu.be links. */
export const getYouTubeVideoId = (raw: string): string | null => {
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    let id = "";
    if (host === "youtu.be") id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      id = url.searchParams.get("v") ?? (url.pathname.match(/^\/(?:live|embed|shorts)\/([^/?]+)/)?.[1] ?? "");
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
};

/**
 * One place to share anything: a story-sized image (Instagram / WhatsApp
 * stories and posts), the link through the system share sheet, or a copy of
 * the link. In the Android and iOS apps both open the native share sheet.
 */
const ShareSheet: React.FC<ShareSheetProps> = ({ open, onClose, title, url, text, makeImage: makeStoryImage, fileName, imageAspect, streamOverlayGameId, tvGameId, teams, scoringHere = false, onShowCards, part }) => {
  const navigate = useNavigate();
  const makeImage = part ? undefined : makeStoryImage;
  const tvUrl = tvGameId ? `${APP_URL}/tv/${encodeURIComponent(tvGameId)}` : "";
  const [youtubeLink, setYoutubeLink] = React.useState("");
  const youtubeVideoId = getYouTubeVideoId(youtubeLink);
  const [graphicsInVideo, setGraphicsInVideo] = React.useState(false);
  const publicTvUrl = youtubeVideoId ? `${tvUrl}?video=${youtubeVideoId}${graphicsInVideo ? "&graphics=stream" : ""}` : tvUrl;
  const [tvCopied, setTvCopied] = React.useState(false);
  // Live-stream overlay tools: every device (desktop, phone and tablet
  // browsers, and the apps). Phone streaming apps take the same link.
  const overlayEnabled = Boolean(streamOverlayGameId) && part !== "tv";
  const [overlayLink, setOverlayLink] = React.useState<OverlayLinkResult | { status: "loading" } | null>(null);
  const streamOverlayUrl = overlayLink?.status === "ready" ? overlayLink.url : undefined;
  // One link for all matches this account scores; "" until (or unless) the server gives it.
  const [channelUrl, setChannelUrl] = React.useState("");
  const [everyMatch, setEveryMatch] = React.useState(false);
  /** The link shown, copied and adjusted. */
  const chosenOverlayUrl = everyMatch && channelUrl ? channelUrl : streamOverlayUrl;
  const aspect = imageAspect ?? { w: 9, h: 16 };
  const landscape = aspect.w > aspect.h;
  const { t } = useTranslation();
  const [image, setImage] = React.useState<Blob | null>(null);
  const [preview, setPreview] = React.useState("");
  const [building, setBuilding] = React.useState(false);
  const [busy, setBusy] = React.useState<"" | "image" | "link">("");
  const [copied, setCopied] = React.useState(false);
  const [overlayCopied, setOverlayCopied] = React.useState(false);
  const [overlayHelpOpen, setOverlayHelpOpen] = React.useState(false);
  const [overlayEditorOpen, setOverlayEditorOpen] = React.useState(false);
  const [thumbnailOpen, setThumbnailOpen] = React.useState(false);
  const [message, setMessage] = React.useState("");
  const native = Capacitor.isNativePlatform();
  const hasSheet = canShareNatively();

  React.useEffect(() => {
    if (!open || !makeImage) return undefined;
    let cancelled = false;
    let objectUrl = "";
    setBuilding(true);
    setImage(null);
    makeImage()
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImage(blob);
        setPreview(objectUrl);
      })
      .catch(() => !cancelled && setMessage(t("Couldn't create the image. You can still share the link.")))
      .finally(() => !cancelled && setBuilding(false));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setPreview("");
    };
    // makeImage is recreated by callers on every render; rebuild only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  React.useEffect(() => {
    if (!open) {
      setCopied(false);
      setOverlayCopied(false);
      setTvCopied(false);
      setYoutubeLink("");
      setGraphicsInVideo(false);
      setOverlayHelpOpen(false);
      setMessage("");
      setBusy("");
    }
  }, [open]);

  const doShare = async (withImage: boolean) => {
    setBusy(withImage ? "image" : "link");
    setMessage("");
    const outcome = await shareNative({
      title,
      text,
      url,
      image: withImage ? image ?? undefined : undefined,
      fileName,
    });
    setBusy("");
    if (outcome === "unsupported") {
      const ok = await copyText(url);
      setMessage(ok ? t("Sharing isn't available here, so the link was copied.") : t("Copy the link below to share it."));
    }
  };

  const copy = async () => {
    const ok = await copyText(url);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 1800);
    else setMessage(t("Copy the link below to share it."));
  };

  const loadOverlayLink = React.useCallback(
    async (background = false) => {
      if (!streamOverlayGameId) return;
      // A background re-check (sign-in changed) keeps a ready link on screen
      // until the answer arrives, so the placement editor, which needs the
      // link, doesn't close and reopen.
      if (!background) setOverlayLink({ status: "loading" });
      const result = await requestOverlayLink(streamOverlayGameId);
      setOverlayLink((current) =>
        current?.status === "ready" && result.status === "ready" && current.url === result.url ? current : result,
      );
    },
    [streamOverlayGameId],
  );

  // Fetch the private overlay link when the sheet opens, and again after the
  // user signs in (e.g. in another tab), so the link just appears.
  React.useEffect(() => {
    if (!open || !overlayEnabled) return undefined;
    loadOverlayLink();
    let timer: number | undefined;
    const unsubscribe = AuthService.subscribe(() => {
      window.clearTimeout(timer);
      // Give the scorer's app a moment to tell the server who signed in.
      timer = window.setTimeout(() => loadOverlayLink(true), 900);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [open, overlayEnabled, loadOverlayLink]);

  const hasOverlayLink = Boolean(streamOverlayUrl);
  React.useEffect(() => {
    if (!open || !hasOverlayLink) return undefined;
    let cancelled = false;
    requestChannelLink().then((link) => !cancelled && setChannelUrl(link));
    return () => {
      cancelled = true;
    };
  }, [open, hasOverlayLink]);

  const goLive = async () => {
    if (!streamOverlayUrl) return;
    try {
      await openGoLive(streamOverlayUrl);
    } catch {
      setMessage(t("Couldn't open the camera screen. Please try again."));
    }
  };

  const cameraLink = streamOverlayUrl ? cameraLinkFrom(streamOverlayUrl) : "";
  const [cameraCopied, setCameraCopied] = React.useState(false);
  const sendCameraLink = async () => {
    const outcome = hasSheet
      ? await shareNative({ title: t("Film this match"), text: t("Open this on the phone that films the match"), url: cameraLink })
      : "unsupported";
    if (outcome !== "unsupported") return;
    const ok = await copyText(cameraLink);
    setCameraCopied(ok);
    if (ok) window.setTimeout(() => setCameraCopied(false), 1800);
    else setMessage(t("Couldn't copy the camera link."));
  };

  const [panelCopied, setPanelCopied] = React.useState(false);
  const panelLink = chosenOverlayUrl ? panelLinkFrom(chosenOverlayUrl) : "";
  // A computer opens it in a small window; a phone sends the link to the computer.
  const canOpenPanel = !native && window.matchMedia?.("(pointer: fine)")?.matches;
  const openPanel = async () => {
    if (canOpenPanel) {
      window.open(panelLink, "csc-stream-panel", "popup,width=360,height=680");
      return;
    }
    const ok = await copyText(panelLink);
    setPanelCopied(ok);
    if (ok) window.setTimeout(() => setPanelCopied(false), 1800);
  };

  const copyOverlay = async () => {
    if (!chosenOverlayUrl) return;
    const ok = await copyText(chosenOverlayUrl);
    setOverlayCopied(ok);
    if (ok) window.setTimeout(() => setOverlayCopied(false), 1800);
    else setMessage(t("Couldn't copy. Long-press the overlay link to copy it."));
  };

  const download = () => {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview;
    a.download = fileName || "cricket-score.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}
    >
      <DialogTitle sx={{ fontWeight: 900, pr: 6 }}>
        {part ? t("Live video and stream") : title}
        <IconButton onClick={onClose} aria-label={t("Close")} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "16px !important", pb: 2.5, bgcolor: "#f3f6f8" }}>
        {makeImage && (
          <Box
            sx={{
              mx: "auto",
              mb: 2,
              width: landscape ? "min(100%, 420px)" : "min(52%, 200px)",
              aspectRatio: `${aspect.w} / ${aspect.h}`,
              borderRadius: 2.5,
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
              background: "#0F2E25",
              boxShadow: "0 10px 26px rgba(8,26,56,0.25)",
            }}
          >
            {preview ? (
              <Box component="img" src={preview} alt={t("Share image preview")} sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
            ) : building ? (
              <CircularProgress size={28} sx={{ color: "#D9B45A" }} />
            ) : null}
          </Box>
        )}

        {!part && (
        <>
        <Box sx={{ display: "grid", gap: 1 }}>
          {makeImage && hasSheet && (
            <ButtonBase data-ga-click="share_story_image" disabled={!image || Boolean(busy)} onClick={() => doShare(true)} sx={{ ...optionSx, opacity: image ? 1 : 0.6 }}>
              <OptionIcon bg="linear-gradient(45deg, #f9ce34 0%, #ee2a7b 50%, #6228d7 100%)">
                {busy === "image" ? <CircularProgress size={20} sx={{ color: "#fff" }} /> : <Instagram />}
              </OptionIcon>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Share to story or post")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("Instagram, WhatsApp, Facebook, Snapchat…")}
                </Typography>
              </Box>
            </ButtonBase>
          )}
          {hasSheet && (
            <ButtonBase data-ga-click="share_link_native" disabled={Boolean(busy)} onClick={() => doShare(false)} sx={optionSx}>
              <OptionIcon bg="linear-gradient(135deg, #1f5443 0%, #0F2E25 100%)">
                {busy === "link" ? <CircularProgress size={20} sx={{ color: "#fff" }} /> : <IosShareRounded />}
              </OptionIcon>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Share link")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("WhatsApp, Messages, email and more")}
                </Typography>
              </Box>
            </ButtonBase>
          )}
          {makeImage && !native && (
            <ButtonBase data-ga-click="share_download_image" disabled={!preview} onClick={download} sx={{ ...optionSx, opacity: preview ? 1 : 0.6 }}>
              <OptionIcon bg="#526274">
                <DownloadRounded />
              </OptionIcon>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Download image")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("Post it as a story from your phone")}
                </Typography>
              </Box>
            </ButtonBase>
          )}
        </Box>

        <Box
          sx={{
            mt: 1.5,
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
          <LinkRounded sx={{ color: "#6b7785", flex: "none" }} />
          <Typography
            sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 13.5, color: "#0c3558 !important", whiteSpace: "normal", overflowWrap: "break-word", userSelect: "all" }}
          >
            {url.replace(/^https?:\/\/(www\.)?/, "")}
          </Typography>
          <Button
            data-ga-click="copy_share_link"
            onClick={copy}
            size="small"
            variant="contained"
            disableElevation
            startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />}
            sx={{ flex: "none", borderRadius: 99, fontWeight: 800, px: 1.5 }}
          >
            {copied ? t("Copied") : t("Copy")}
          </Button>
        </Box>
        </>
        )}

        {tvGameId && (!part || part === "tv") && (
          <Box
            sx={{
              mt: part ? 0 : 1.5,
              p: 1.5,
              borderRadius: 2.5,
              background: "#fff",
              border: "1px solid rgba(12,53,88,0.12)",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <OptionIcon bg="linear-gradient(135deg, #1f5443 0%, #0F2E25 100%)">
                <TvRounded sx={{ color: "#F1D68A" }} />
              </OptionIcon>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>{t("Watch live with scorecard")}</Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("Add a YouTube Live link so everyone can watch the video and follow the live score.")}
                </Typography>
              </Box>
            </Box>
            <TextField
              fullWidth size="small" label={t("YouTube Live link (optional)")}
              placeholder="https://www.youtube.com/watch?v=…"
              value={youtubeLink} onChange={(event) => setYoutubeLink(event.target.value)}
              error={Boolean(youtubeLink.trim()) && !youtubeVideoId}
              helperText={youtubeLink.trim() && !youtubeVideoId ? t("Enter a valid public YouTube video or live link.") : t("The link is included in the public TV page you share.")}
              sx={{ mt: 1.5, background: "#fff" }}
            />
            {youtubeVideoId && (
              <FormControlLabel
                control={<Checkbox size="small" checked={graphicsInVideo} onChange={(e) => setGraphicsInVideo(e.target.checked)} />}
                label={t("My video already shows the score (OBS, Streamlabs or Prism)")}
                sx={{ mt: 0.5, "& .MuiFormControlLabel-label": { fontSize: 13, fontWeight: 700, color: "#0c3558" } }}
              />
            )}
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
              <Button
                data-ga-click="share_tv_view_open"
                onClick={() => {
                  // Web: a new tab, so the live score page stays open. The
                  // apps can't open tabs, so they show it in the app.
                  if (!native) {
                    window.open(publicTvUrl, "_blank", "noopener");
                    return;
                  }
                  onClose();
                  navigate(publicTvUrl.replace(APP_URL, ""), { state: { from: "viewer" } });
                }}
                size="small"
                variant="contained"
                disableElevation
                startIcon={<TvRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, px: 1.5, textTransform: "none" }}
              >
                {t("Open TV view")}
              </Button>
              <Button
                data-ga-click="share_tv_view_copy"
                onClick={async () => {
                  const ok = await copyText(publicTvUrl);
                  setTvCopied(ok);
                  if (ok) window.setTimeout(() => setTvCopied(false), 1800);
                  else setMessage(t("Copy the link below to share it."));
                }}
                size="small"
                variant="outlined"
                startIcon={tvCopied ? <CheckRounded /> : <ContentCopyRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, px: 1.5, textTransform: "none" }}
              >
                {tvCopied ? t("Copied") : t("Copy TV link")}
              </Button>
            </Box>
            {onShowCards && (
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid rgba(12,53,88,0.12)" }}>
                <Typography sx={{ fontWeight: 600, color: "#526274 !important", fontSize: 12.5 }}>
                  {t("Put the match summary, graphs, messages and other cards on screen for everyone watching.")}
                </Typography>
                <Button
                  data-ga-click="share_tv_show_cards"
                  onClick={onShowCards}
                  fullWidth
                  variant="contained"
                  disableElevation
                  startIcon={<LiveTvRounded />}
                  sx={{ mt: 1, borderRadius: 99, fontWeight: 800, textTransform: "none" }}
                >
                  {t("Show on stream")}
                </Button>
              </Box>
            )}
          </Box>
        )}

        {overlayEnabled && (
          <Box
            sx={{
              mt: part ? 0 : 1.5,
              p: 1.5,
              borderRadius: 2.5,
              background: "#fff",
              border: "1px solid rgba(12,53,88,0.12)",
            }}
          >
            {part !== "camera" && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <OptionIcon bg="#e53935">
                <LiveTvRounded />
              </OptionIcon>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 15 }}>
                  {t("Show score on your live stream")}
                </Typography>
                <Typography sx={{ fontWeight: 600, color: "#6b7785 !important", fontSize: 12.5 }}>
                  {t("YouTube or Facebook Live, using OBS, Streamlabs or Prism")}
                </Typography>
              </Box>
            </Box>
            )}
            {!streamOverlayUrl && (
              <Box sx={{ mt: 1 }}>
                <Typography sx={{ fontWeight: 600, fontSize: 13, color: "#3d4b5a !important" }}>
                  {!overlayLink || overlayLink.status === "loading"
                    ? t("Getting your private overlay link…")
                    : overlayLink.status === "login"
                      ? native
                        ? t("Sign in from the menu to get the overlay link, then tap Try again. Only the person scoring this match (or the tournament organizer) can get it, so nobody else can put your match on their stream.")
                        : t("Sign in to get the overlay link. Only the person scoring this match (or the tournament organizer) can get it, so nobody else can put your match on their stream.")
                      : overlayLink.status === "denied" || overlayLink.status === "error"
                        ? t(overlayLink.message)
                        : null}
                </Typography>
                {overlayLink && overlayLink.status !== "loading" && (
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
                    {/* In the apps a new tab can't open; the message says to use the menu. */}
                    {overlayLink.status === "login" && !native && (
                      <Button
                        data-ga-click="stream_overlay_sign_in"
                        onClick={() => window.open("/login", "_blank", "noopener")}
                        size="small"
                        variant="contained"
                        disableElevation
                        sx={{ borderRadius: 99, fontWeight: 800, px: 1.5, textTransform: "none" }}
                      >
                        {t("Sign in")}
                      </Button>
                    )}
                    <Button
                      data-ga-click="stream_overlay_retry"
                      onClick={() => loadOverlayLink()}
                      size="small"
                      sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
                    >
                      {t("Try again")}
                    </Button>
                  </Box>
                )}
              </Box>
            )}
            {streamOverlayUrl && scoringHere && hasNewAppFeatures() && part !== "overlay" && (
              <Box sx={{ mt: part ? 0 : 1.25, p: 1.25, borderRadius: 2, background: "#0F2E25", display: "flex", gap: 1.5, alignItems: "center" }}>
                <QrCode value={cameraLink} size={144} label={t("Camera link QR code")} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, fontSize: 14.5, color: "#fff !important" }}>{t("Film with another phone")}</Typography>
                  <Typography sx={{ mt: 0.25, fontWeight: 600, fontSize: 12.5, color: "#fff !important" }}>
                    {t("Scan this with an iPhone or Android phone that has the newest version of the app, then tap Go live. Keep scoring here: every ball and card shows on the video.")}
                  </Typography>
                  <Button
                    data-ga-click="stream_camera_link"
                    onClick={sendCameraLink}
                    size="small"
                    variant="outlined"
                    sx={{ mt: 1, borderRadius: 99, fontWeight: 800, textTransform: "none", color: "#fff", borderColor: "#D9B45A", "&:hover": { borderColor: "#F6E1A2" } }}
                  >
                    {cameraCopied ? t("Copied") : t("Send camera link")}
                  </Button>
                </Box>
              </Box>
            )}
            {streamOverlayUrl && !scoringHere && canGoLiveFromPhone() && (
              <Box sx={{ mt: 1.25 }}>
                <Button
                  data-ga-click="stream_go_live_phone"
                  onClick={goLive}
                  variant="contained"
                  disableElevation
                  fullWidth
                  startIcon={<VideocamRounded />}
                  sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none", background: "#d32f2f", color: "#fff", "&:hover": { background: "#b71c1c" } }}
                >
                  {t("Go live from this phone")}
                </Button>
                <Typography sx={{ mt: 0.75, fontWeight: 600, fontSize: 12.5, color: "#6b7785 !important" }}>
                  {t("Films the match with the score on the video and streams it to your YouTube channel. Score on another phone.")}
                </Typography>
              </Box>
            )}
            {streamOverlayUrl && chosenOverlayUrl && part !== "camera" && (
            <>
            {channelUrl && (
              <Box sx={{ mt: 1.25 }}>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  fullWidth
                  value={everyMatch}
                  onChange={(_, v: boolean | null) => v !== null && setEveryMatch(v)}
                  aria-label={t("Overlay link for")}
                >
                  <ToggleButton value={false} data-ga-click="stream_overlay_this_match" sx={{ textTransform: "none", fontWeight: 800, lineHeight: 1.2 }}>
                    {t("This match")}
                  </ToggleButton>
                  <ToggleButton value data-ga-click="stream_overlay_every_match" sx={{ textTransform: "none", fontWeight: 800, lineHeight: 1.2 }}>
                    {t("Every match I score")}
                  </ToggleButton>
                </ToggleButtonGroup>
                {everyMatch && (
                  <Typography sx={{ mt: 0.75, fontWeight: 600, fontSize: 12.5, color: "#3d4b5a !important" }}>
                    {t("Set this link up once. It always shows the match you are scoring with this account, and moves to your next match by itself.")}
                  </Typography>
                )}
              </Box>
            )}
            <Typography
              sx={{ mt: 1, fontWeight: 700, fontSize: 13, color: "#0c3558 !important", whiteSpace: "normal", overflowWrap: "break-word", userSelect: "all" }}
            >
              {chosenOverlayUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\?key=.*$/, "?key=••••••")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
              <Button
                data-ga-click="copy_stream_overlay_link"
                onClick={copyOverlay}
                size="small"
                variant="contained"
                disableElevation
                startIcon={overlayCopied ? <CheckRounded /> : <ContentCopyRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, px: 1.5 }}
              >
                {overlayCopied ? t("Copied") : t("Copy overlay link")}
              </Button>
              <Button
                data-ga-click="stream_overlay_adjust"
                onClick={() => setOverlayEditorOpen(true)}
                size="small"
                variant="outlined"
                startIcon={<OpenWithRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
              >
                {t("Adjust position & size")}
              </Button>
              <Button
                data-ga-click="stream_overlay_help"
                onClick={() => setOverlayHelpOpen((v) => !v)}
                size="small"
                sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
              >
                {overlayHelpOpen ? t("Hide steps") : t("How to set it up")}
              </Button>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
              <Button
                data-ga-click="stream_thumbnail"
                onClick={() => setThumbnailOpen(true)}
                size="small"
                variant="outlined"
                startIcon={<ImageRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
              >
                {t("YouTube thumbnail")}
              </Button>
              <Button
                data-ga-click="stream_panel"
                onClick={openPanel}
                size="small"
                variant="outlined"
                startIcon={panelCopied ? <CheckRounded /> : <KeyboardRounded />}
                sx={{ borderRadius: 99, fontWeight: 800, textTransform: "none" }}
              >
                {canOpenPanel ? t("Control panel") : panelCopied ? t("Copied") : t("Copy control panel link")}
              </Button>
            </Box>
            <Typography sx={{ mt: 0.75, fontWeight: 600, fontSize: 12.5, color: "#526274 !important" }}>
              {t("The control panel puts cards on the stream from the computer, with buttons and single keys. Keep its link private.")}
            </Typography>
            {overlayHelpOpen && (
              <Box component="ol" sx={{ m: 0, mt: 1, pl: 2.5, color: "#3d4b5a", fontSize: 13, fontWeight: 600, "& li": { mb: 0.5 } }}>
                <li>{t("Copy the overlay link above and send it to the device that runs your stream. Keep it private: anyone with this link can show your match's score.")}</li>
                <li>{t("OBS or Streamlabs: add a source, choose \"Browser\", paste the link, and set width 1920 and height 1080.")}</li>
                <li>{t("Put the browser source above your camera. The background is transparent, so only the score bar shows.")}</li>
                <li>{t("Phone streaming apps: add a web or browser overlay with the same link. If the app can't show transparency, add &bg=green to the end of the link and use its chroma key.")}</li>
                <li>{t("Want it somewhere else or bigger? Tap \"Adjust position & size\", drag the bar where you want it, and copy that link instead.")}</li>
                <li>{t("Keep scoring in this app as usual. The overlay updates on every ball.")}</li>
                <li>{t("Tap \"Show on stream\" on the scoring screen to put scorecards, squads or player cards on the video, like on TV.")}</li>
              </Box>
            )}
            </>
            )}
          </Box>
        )}

        {streamOverlayGameId && (
          <ThumbnailDialog open={thumbnailOpen} onClose={() => setThumbnailOpen(false)} gameId={streamOverlayGameId} teams={teams} />
        )}

        {streamOverlayUrl && (
          <StreamOverlayEditor
            open={overlayEditorOpen}
            onClose={() => setOverlayEditorOpen(false)}
            overlayUrl={chosenOverlayUrl ?? streamOverlayUrl}
            previewUrl={streamOverlayUrl}
          />
        )}

        {message && (
          <Typography sx={{ mt: 1.25, textAlign: "center", fontWeight: 700, fontSize: 13, color: "#526274 !important" }}>{message}</Typography>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ShareSheet;
