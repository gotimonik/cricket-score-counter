import React from "react";
import { Box, Button, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, TextField, Typography } from "@mui/material";
import { AddPhotoAlternateRounded, CloseRounded, DownloadRounded, IosShareRounded } from "@mui/icons-material";
import { Capacitor } from "@capacitor/core";
import { useTranslation } from "react-i18next";
import { API_ROOT_URL } from "../../services/AuthService";
import { DEFAULT_OVERLAY_THEME, loadStreamTheme } from "../../utils/overlayThemes";
import { canShareNatively, shareNative } from "../../utils/share";
import { drawThumbnail, THUMBNAIL_DESIGNS, thumbnailBlob, type ThumbnailDesign } from "../../utils/streamThumbnail";
import StreamThemePicker from "./StreamThemePicker";

interface Props {
  open: boolean;
  onClose: () => void;
  gameId: string;
  /** Known team names; a tournament match's names and logos are looked up. */
  teams?: string[];
}

type LiveMatch = { tournamentName?: string; team1?: { name?: string; logoUrl?: string }; team2?: { name?: string; logoUrl?: string } };

const MAX_PHOTO = 20 * 1024 * 1024;

/** The picture people see on YouTube before they open the live stream. */
const ThumbnailDialog: React.FC<Props> = ({ open, onClose, gameId, teams }) => {
  const { t } = useTranslation();
  const native = Capacitor.isNativePlatform();
  const [design, setDesign] = React.useState<ThumbnailDesign>("versus");
  const [theme, setTheme] = React.useState("");
  const [text, setText] = React.useState({ team1: "", team2: "", title: "", detail: "" });
  const [logos, setLogos] = React.useState<[string, string]>(["", ""]);
  const [photo, setPhoto] = React.useState("");
  const [preview, setPreview] = React.useState("");
  const [blob, setBlob] = React.useState<Blob | null>(null);
  const [message, setMessage] = React.useState("");
  const [name1, name2] = teams ?? [];

  React.useEffect(() => {
    if (!open) return undefined;
    setMessage("");
    setTheme(loadStreamTheme() || DEFAULT_OVERLAY_THEME);
    setText({
      team1: name1 ?? "",
      team2: name2 ?? "",
      title: "",
      detail: new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
    });
    setLogos(["", ""]);
    if (!/^T[A-Z0-9]{6}$/.test(gameId)) return undefined;
    let cancelled = false;
    fetch(`${API_ROOT_URL}/api/v1/live/${encodeURIComponent(gameId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { match?: LiveMatch } | null) => {
        const m = data?.match;
        if (cancelled || !m) return;
        // Whatever was typed meanwhile stays.
        setText((now) => ({
          ...now,
          team1: now.team1 || m.team1?.name || "",
          team2: now.team2 || m.team2?.name || "",
          title: now.title || m.tournamentName || "",
        }));
        // The batting order can differ from the fixture's.
        const logoOf = (name?: string) => [m.team1, m.team2].find((x) => x?.name && x.name === name)?.logoUrl ?? "";
        setLogos([logoOf(name1 || m.team1?.name), logoOf(name2 || m.team2?.name)]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, gameId, name1, name2]);

  React.useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  React.useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    let url = "";
    // Not for every letter typed.
    const timer = window.setTimeout(async () => {
      try {
        const made = await thumbnailBlob(await drawThumbnail({ ...text, logo1: logos[0], logo2: logos[1], design, theme, photo }));
        if (cancelled) return;
        url = URL.createObjectURL(made);
        setBlob(made);
        setPreview(url);
      } catch {
        if (!cancelled) setMessage(t("Couldn't create the image."));
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, text, logos, design, theme, photo, t]);

  const pickPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MAX_PHOTO) {
      setMessage(t("Choose a picture of up to 20 MB."));
      return;
    }
    setMessage("");
    setPhoto(URL.createObjectURL(file));
    setDesign((d) => (d === "versus" || d === "split" ? "photo" : d));
  };

  const download = () => {
    const a = document.createElement("a");
    a.href = preview;
    a.download = "youtube-thumbnail.jpg";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const share = async () => {
    if (!blob) return;
    const outcome = await shareNative({ title: t("YouTube thumbnail"), url: "", image: blob, fileName: "youtube-thumbnail.jpg" });
    if (outcome === "unsupported") setMessage(t("Sharing isn't available here. Press and hold the picture to save it."));
  };

  const field = (key: keyof typeof text, label: string, max: number) => (
    <TextField size="small" fullWidth label={label} value={text[key]} inputProps={{ maxLength: max }} onChange={(e) => setText((now) => ({ ...now, [key]: e.target.value }))} sx={{ background: "#fff" }} />
  );
  const pill = { borderRadius: 99, fontWeight: 800, textTransform: "none" } as const;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}>
      <DialogTitle sx={{ fontWeight: 900, pr: 6 }}>
        {t("YouTube thumbnail")}
        <IconButton onClick={onClose} aria-label={t("Close")} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "16px !important", pb: 2.5, bgcolor: "#f3f6f8" }}>
        <Box sx={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 2, overflow: "hidden", background: "#0F2E25", boxShadow: "0 10px 26px rgba(8,26,56,0.25)" }}>
          {preview && <Box component="img" src={preview} alt={t("Thumbnail preview")} sx={{ width: "100%", height: "100%", display: "block" }} />}
        </Box>
        <Box role="radiogroup" aria-label={t("Design")} sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 1, mt: 1.5 }}>
          {THUMBNAIL_DESIGNS.map((d) => (
            <ButtonBase
              key={d.id}
              role="radio"
              aria-checked={design === d.id}
              data-ga-click={`thumbnail_design_${d.id}`}
              onClick={() => setDesign(d.id)}
              sx={{ minHeight: 40, px: 1, borderRadius: 2, fontWeight: 800, fontSize: 13.5, border: "2px solid", borderColor: design === d.id ? "#0F2E25" : "rgba(12,53,88,0.12)", background: design === d.id ? "#0F2E25" : "#fff", color: design === d.id ? "#fff" : "#0c3558" }}
            >
              {t(d.label)}
            </ButtonBase>
          ))}
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.5 }}>
          <Button component="label" size="small" variant="outlined" startIcon={<AddPhotoAlternateRounded />} sx={pill}>
            {photo ? t("Change photo") : t("Add a photo")}
            <input type="file" accept="image/*" hidden onChange={pickPhoto} aria-label={t("Add a photo")} />
          </Button>
          {photo && (
            <Button size="small" onClick={() => setPhoto("")} sx={pill}>
              {t("Remove photo")}
            </Button>
          )}
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25, mt: 1.5 }}>
          {field("team1", t("Team 1"), 60)}
          {field("team2", t("Team 2"), 60)}
          {field("title", t("Tournament or series"), 80)}
          {field("detail", t("Date, time or stage"), 80)}
        </Box>
        <Typography sx={{ mt: 1.5, mb: 0.75, fontWeight: 800, fontSize: 13.5, color: "#0c3558 !important" }}>{t("Theme")}</Typography>
        <StreamThemePicker value={theme} onChange={setTheme} />
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 2 }}>
          {!native && (
            <Button data-ga-click="thumbnail_download" variant="contained" disableElevation disabled={!preview} startIcon={<DownloadRounded />} onClick={download} sx={pill}>
              {t("Download")}
            </Button>
          )}
          {canShareNatively() && (
            <Button data-ga-click="thumbnail_share" variant={native ? "contained" : "outlined"} disableElevation disabled={!blob} startIcon={<IosShareRounded />} onClick={share} sx={pill}>
              {t("Save or share")}
            </Button>
          )}
        </Box>
        <Typography sx={{ mt: 1.25, fontWeight: 600, fontSize: 12.5, color: "#526274 !important" }}>
          {message || t("In YouTube Studio, open your live stream, tap Edit and upload this picture as the thumbnail.")}
        </Typography>
      </DialogContent>
    </Dialog>
  );
};

export default ThumbnailDialog;
