import React from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { AddRounded, ArrowDownwardRounded, ArrowUpwardRounded, ImageRounded, MovieRounded, MusicNoteRounded, PlayArrowRounded } from "@mui/icons-material";
import MediaService from "../../services/MediaService";
import TournamentService from "../../services/TournamentService";
import { LOGO_ACCEPTED_TYPES, resizeLogoToDataUrl } from "../../utils/imageResize";
import { canManageBigScreen } from "../../utils/bigScreenAccess";
import { checkClip, MAX_CLIP_SECONDS, prepareSponsorPhoto } from "../../utils/sponsorFiles";
import { addOwnKind, isLightLogo, MAX_OWN_KIND, MAX_OWN_KINDS, MAX_SPONSORS, ownKinds, removeOwnKind, SPONSOR_CUES, SPONSOR_ROLES, sponsorTitles, type Sponsor, type SponsorRole } from "../../utils/sponsors";
import ConfirmDialog from "../ConfirmDialog";
import { ghostButtonSx, ghostIconButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import SponsorLogo from "./SponsorLogo";
import SponsorTryDialog from "./SponsorTryDialog";

type MediaField = "photoUrl" | "videoUrl" | "audioUrl";
/** New files are uploaded on Save; until then their links are local ones. */
type Draft = Sponsor & { logoData?: string; files?: Partial<Record<MediaField, Blob>> };
const MEDIA: { field: MediaField; name: string; accept: string; icon: React.ReactNode }[] = [
  { field: "photoUrl", name: "photo", accept: LOGO_ACCEPTED_TYPES.join(","), icon: <ImageRounded /> },
  { field: "videoUrl", name: "video", accept: "video/mp4,video/webm,video/quicktime", icon: <MovieRounded /> },
  { field: "audioUrl", name: "sound", accept: "audio/*", icon: <MusicNoteRounded /> },
];
const isCue = (id: SponsorRole) => (SPONSOR_CUES as readonly string[]).includes(id);
const EMPTY: Draft = { id: "", name: "", logoUrl: "", link: "", dark: false };
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Organizer only: the tournament's sponsors, in order. The first is the main sponsor. */
const SponsorsCard: React.FC<{ tournamentId: string; sponsors: Sponsor[]; onSaved: (sponsors: Sponsor[]) => void }> = ({ tournamentId, sponsors, onSaved }) => {
  /** Kinds, photo, video and sound: being tried out by the owner first. */
  const full = canManageBigScreen();
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [removing, setRemoving] = React.useState<Sponsor | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [draftError, setDraftError] = React.useState("");
  const [trying, setTrying] = React.useState<Sponsor | null>(null);
  const [step, setStep] = React.useState("");
  /** The organizer's own kind while it is typed; null: the box is closed. */
  const [own, setOwn] = React.useState<string | null>(null);
  /** What is still in the box counts too, also without pressing Add. */
  const withOwn = (d: Draft): Draft => (own?.trim() ? { ...d, roleText: addOwnKind(d.roleText, own) } : d);
  const addOwn = () => {
    setDraft((d) => d && withOwn(d));
    setOwn(null);
  };
  const fileRef = React.useRef<HTMLInputElement>(null);

  const save = async (next: Sponsor[]) => {
    setBusy(true);
    setError("");
    try {
      onSaved(await TournamentService.updateSponsors(tournamentId, next));
      return "";
    } catch (e) {
      return messageOf(e, "Couldn't save the sponsors.");
    } finally {
      setBusy(false);
    }
  };
  const saveList = async (next: Sponsor[]) => setError(await save(next));
  const move = (from: number, to: number) => {
    const next = [...sponsors];
    next.splice(to, 0, ...next.splice(from, 1));
    void saveList(next);
  };

  const pick = async (file?: File) => {
    if (!file) return;
    setDraftError("");
    setBusy(true);
    try {
      const logoData = await resizeLogoToDataUrl(file);
      const dark = await isLightLogo(logoData);
      setDraft((d) => d && { ...d, logoData, logoUrl: logoData, dark });
    } catch (e) {
      setDraftError(messageOf(e, "Couldn't use that image."));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const pickMedia = async (field: MediaField, file?: File) => {
    if (!file) return;
    setDraftError("");
    setBusy(true);
    try {
      let ready: Blob = file;
      if (field === "photoUrl") ready = await prepareSponsorPhoto(file);
      else await checkClip(file, field === "videoUrl" ? "video" : "audio");
      setDraft((d) => d && { ...d, [field]: URL.createObjectURL(ready), files: { ...d.files, [field]: ready } });
    } catch (e) {
      setDraftError(messageOf(e, "Couldn't use that file."));
    } finally {
      setBusy(false);
    }
  };
  const saveDraft = async () => {
    if (!draft) return;
    setDraftError("");
    setBusy(true);
    const { logoData, files, ...sponsor } = withOwn(draft);
    addOwn();
    try {
      if (logoData) sponsor.logoUrl = await MediaService.uploadImage(logoData, "sponsor");
      for (const m of MEDIA) {
        const file = files?.[m.field];
        if (!file) continue;
        setStep(`Uploading ${m.name}…`);
        const link = await MediaService.uploadFile(file);
        sponsor[m.field] = link;
        // Uploaded: not again if something later goes wrong.
        setDraft((d) => d && { ...d, [m.field]: link, files: { ...d.files, [m.field]: undefined } });
      }
    } catch (e) {
      setBusy(false);
      setDraftError(messageOf(e, "Couldn't upload the files."));
      return;
    } finally {
      setStep("");
    }
    const isNew = !sponsors.some((s) => s.id === sponsor.id);
    const problem = await save(isNew ? [...sponsors, sponsor] : sponsors.map((s) => (s.id === sponsor.id ? sponsor : s)));
    if (problem) setDraftError(problem);
    else setDraft(null);
  };
  const edit = (next: Draft) => {
    setDraftError("");
    setOwn(null);
    setDraft(next);
  };

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK }}>Sponsors</Typography>
          <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
            {full
              ? "Title, co-title, ball, four, six, wicket, drinks break and more. Logos show on the tournament page, live scores and your stream. On the big screen they play with photo, video and sound."
              : "Their logos show on the tournament page, the live score page, TV view and your live stream."}
          </Typography>
        </Box>
        <Button data-ga-click="sponsor_add" variant="contained" startIcon={<AddRounded />} disabled={busy || sponsors.length >= MAX_SPONSORS} onClick={() => edit(EMPTY)} sx={{ ...goldButtonSx, flex: "none" }}>
          Add sponsor
        </Button>
      </Stack>
      {sponsors.length >= MAX_SPONSORS && (
        <Typography sx={{ mt: 1, fontSize: 14, color: SOFT }}>You have the most a tournament can have: {MAX_SPONSORS}.</Typography>
      )}
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      {sponsors.length > 0 && (
        <Stack component="ul" spacing={0.75} sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5 }}>
          {sponsors.map((s, i) => (
            <Stack component="li" key={s.id} direction="row" alignItems="center" spacing={1} useFlexGap sx={{ px: 1.25, py: 1, ...softCardSx, borderRadius: 3, flexWrap: "wrap" }}>
              <SponsorLogo sponsor={s} height={48} width={84} pad={5} style={{ flex: "none", border: "1px solid rgba(15,46,37,0.12)" }} name={<span aria-hidden style={{ color: "#0F2E25", fontWeight: 900, fontSize: 22 }}>{s.name.slice(0, 1).toUpperCase()}</span>} />
              <Box sx={{ flex: "1 1 120px", minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, color: "#0F2E25", overflowWrap: "anywhere", lineHeight: 1.25 }}>{s.name}</Typography>
                {i === 0 && <Typography sx={{ fontSize: 12, fontWeight: 800, color: "#7a5300" }}>Main sponsor</Typography>}
                {full && sponsorTitles(s).length > 0 && <Typography sx={{ fontSize: 13, fontWeight: 700, color: SOFT, overflowWrap: "anywhere" }}>{sponsorTitles(s).join(" · ")}</Typography>}
              </Box>
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flex: "none" }}>
                <IconButton aria-label={`Move ${s.name} up`} disabled={busy || i === 0} onClick={() => move(i, i - 1)} sx={{ ...ghostIconButtonSx, width: 40, height: 40 }}>
                  <ArrowUpwardRounded fontSize="small" />
                </IconButton>
                <IconButton aria-label={`Move ${s.name} down`} disabled={busy || i === sponsors.length - 1} onClick={() => move(i, i + 1)} sx={{ ...ghostIconButtonSx, width: 40, height: 40 }}>
                  <ArrowDownwardRounded fontSize="small" />
                </IconButton>
                {full && <Button size="small" aria-label={`Play ${s.name}`} startIcon={<PlayArrowRounded />} onClick={() => setTrying(s)} sx={{ textTransform: "none", fontWeight: 800, color: "#0F2E25" }}>Play</Button>}
                <Button size="small" aria-label={`Edit ${s.name}`} disabled={busy} onClick={() => edit(s)} sx={{ textTransform: "none", fontWeight: 800, color: "#0F2E25" }}>Edit</Button>
                <Button size="small" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => setRemoving(s)} sx={{ textTransform: "none", fontWeight: 800, color: "#b42318" }}>Remove</Button>
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}
      <Typography sx={{ mt: 1.25, fontSize: 13.5, color: SOFT }}>
        Paid sponsors on a YouTube stream: tick "paid promotion" in the video's details, and check YouTube's rules on sponsors.{full && " Sponsor videos and sounds stay off your stream unless you turn them on in the overlay link."}
      </Typography>

      <Dialog open={Boolean(draft)} onClose={() => !busy && setDraft(null)} fullWidth maxWidth={full ? "sm" : "xs"} PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 900 }}>{draft?.id ? "Edit sponsor" : "Add sponsor"}</DialogTitle>
        {draft && (
          <DialogContent>
            <SponsorLogo
              sponsor={draft}
              height={110}
              style={{ border: "1px solid rgba(15,46,37,0.18)" }}
              name={<Typography component="span" sx={{ color: "#0F2E25", fontWeight: 900, fontSize: 20, textAlign: "center", overflowWrap: "anywhere" }}>{draft.name || "No logo yet"}</Typography>}
            />
            <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: "wrap" }}>
              <Button size="small" startIcon={<ImageRounded />} disabled={busy} onClick={() => fileRef.current?.click()} sx={{ ...ghostButtonSx, minHeight: 38 }}>
                {draft.logoUrl ? "Change logo" : "Choose logo"}
              </Button>
              {draft.logoUrl && (
                <Button size="small" disabled={busy} onClick={() => setDraft({ ...draft, logoUrl: "", logoData: undefined, dark: false })} sx={{ textTransform: "none", fontWeight: 800, color: "#b42318" }}>
                  Remove logo
                </Button>
              )}
            </Stack>
            <Typography sx={{ mt: 0.5, fontSize: 12, color: "#55665f" }}>PNG, JPG or WebP, up to 5 MB. Any shape. Without a logo the name shows.</Typography>
            <input ref={fileRef} type="file" hidden aria-label="Sponsor logo" accept={LOGO_ACCEPTED_TYPES.join(",")} onChange={(e) => pick(e.target.files?.[0])} />
            {draft.logoUrl && (
              <FormControlLabel
                control={<Switch checked={draft.dark} onChange={(e) => setDraft({ ...draft, dark: e.target.checked })} />}
                label={<Typography sx={{ fontSize: 14, fontWeight: 700 }}>Dark background (for white logos)</Typography>}
              />
            )}
            <TextField label="Name" required fullWidth size="small" value={draft.name} inputProps={{ maxLength: 60 }} onChange={(e) => setDraft({ ...draft, name: e.target.value })} sx={{ mt: 1.5 }} />
            <TextField label="Website (optional)" placeholder="www.example.com" fullWidth size="small" type="url" value={draft.link} inputProps={{ maxLength: 280 }} onChange={(e) => setDraft({ ...draft, link: e.target.value })} sx={{ mt: 1.5 }} />
            {full && ([["What kind of sponsor?", false], ["Plays by itself on the big screen on", true]] as const).map(([heading, cues]) => (
              <Box key={heading} role="group" aria-label={heading} sx={{ mt: 2 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#0F2E25" }}>{heading}</Typography>
                <Box sx={{ mt: 0.75, display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                  {SPONSOR_ROLES.filter((r) => isCue(r.id) === cues).map((r) => {
                    const on = Boolean(draft.roles?.includes(r.id));
                    return (
                      <Chip
                        key={r.id}
                        label={cues ? r.label.replace(" sponsor", "") : r.label}
                        aria-pressed={on}
                        variant={on ? "filled" : "outlined"}
                        onClick={() => setDraft({ ...draft, roles: on ? draft.roles!.filter((x) => x !== r.id) : [...(draft.roles ?? []), r.id] })}
                        sx={{ fontWeight: 800, ...(on ? { background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } } : { color: "#0F2E25" }) }}
                      />
                    );
                  })}
                  {!cues && ownKinds(draft).map((kind) => (
                    <Chip
                      key={kind}
                      label={kind}
                      aria-label={`Remove ${kind}`}
                      disabled={busy}
                      onClick={() => setDraft({ ...draft, roleText: removeOwnKind(draft.roleText, kind) })}
                      onDelete={() => setDraft({ ...draft, roleText: removeOwnKind(draft.roleText, kind) })}
                      sx={{ height: "auto", minHeight: 32, maxWidth: "100%", fontWeight: 800, background: "#0F2E25", color: "#fff", "& .MuiChip-label": { whiteSpace: "normal", overflowWrap: "anywhere", py: 0.5 }, "& .MuiChip-deleteIcon": { color: "rgba(255,255,255,0.8)", "&:hover": { color: "#fff" } }, "&:hover, &.Mui-focusVisible": { background: "#1a4638" } }}
                    />
                  ))}
                  {!cues && own === null && ownKinds(draft).length < MAX_OWN_KINDS && (
                    <Chip icon={<AddRounded />} label="Custom" aria-label="Add your own kind" variant="outlined" disabled={busy} onClick={() => setOwn("")} sx={{ fontWeight: 800, color: "#0F2E25", borderStyle: "dashed", borderColor: "#0F2E25", "& .MuiChip-icon": { color: "inherit" } }} />
                  )}
                </Box>
                {!cues && own !== null && (
                  <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                    <TextField
                      autoFocus
                      label="Your own kind"
                      placeholder="Trophy sponsor"
                      fullWidth
                      size="small"
                      value={own}
                      inputProps={{ maxLength: MAX_OWN_KIND }}
                      onChange={(e) => setOwn(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        addOwn();
                      }}
                    />
                    <Button onClick={addOwn} disabled={busy} sx={{ ...ghostButtonSx, flex: "none" }}>{own.trim() ? "Add" : "Close"}</Button>
                  </Stack>
                )}
                {!cues && ownKinds(draft).length > 0 && <Typography sx={{ mt: 0.75, fontSize: 13, color: "#55665f" }}>Your own kinds play when you press them on the control panel.</Typography>}
              </Box>
            ))}
            {full && <Box role="group" aria-label="What it plays" sx={{ mt: 2 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#0F2E25" }}>What it plays</Typography>
              <Typography sx={{ fontSize: 13, color: "#55665f" }}>
                The video shows if there is one, else the photo, else the logo. A sound plays instead of the video's own. Up to {MAX_CLIP_SECONDS} seconds: MP4 up to 25 MB, MP3 or M4A up to 10 MB.
              </Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                {MEDIA.map((m) => {
                  const url = draft[m.field];
                  return (
                    <Box key={m.field} sx={{ p: 1, borderRadius: 2, border: "1px solid rgba(15,46,37,0.14)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
                      <Button component="label" size="small" startIcon={m.icon} disabled={busy} sx={{ ...ghostButtonSx, minHeight: 38 }}>
                        {url ? `Change ${m.name}` : `Add ${m.name}`}
                        <input
                          type="file"
                          hidden
                          aria-label={`Sponsor ${m.name}`}
                          accept={m.accept}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            void pickMedia(m.field, file);
                            e.target.value = "";
                          }}
                        />
                      </Button>
                      {url && (
                        <Button size="small" aria-label={`Remove ${m.name}`} disabled={busy} onClick={() => setDraft({ ...draft, [m.field]: "", files: { ...draft.files, [m.field]: undefined } })} sx={{ textTransform: "none", fontWeight: 800, color: "#b42318" }}>
                          Remove
                        </Button>
                      )}
                      {url && m.field === "photoUrl" && <Box component="img" src={url} alt="" sx={{ height: 52, maxWidth: 120, borderRadius: 1, objectFit: "contain" }} />}
                      {url && m.field === "videoUrl" && <Box component="video" src={url} muted playsInline preload="metadata" sx={{ height: 52, maxWidth: 120, borderRadius: 1, background: "#000" }} />}
                      {url && m.field === "audioUrl" && <Box component="audio" src={url} controls preload="metadata" sx={{ height: 38, flex: "1 1 180px", minWidth: 0, maxWidth: "100%" }} />}
                    </Box>
                  );
                })}
              </Stack>
              <Button size="small" startIcon={<PlayArrowRounded />} disabled={busy || !draft.name.trim()} onClick={() => setTrying(withOwn(draft))} sx={{ ...ghostButtonSx, minHeight: 38, mt: 1 }}>
                Try it
              </Button>
            </Box>}
            {draftError && <Alert severity="error" sx={{ mt: 1.5 }}>{draftError}</Alert>}
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button disabled={busy} onClick={() => setDraft(null)} sx={ghostButtonSx}>Cancel</Button>
          <Button data-ga-click="sponsor_save" variant="contained" disabled={busy || !draft?.name.trim()} onClick={saveDraft} sx={goldButtonSx}>
            {busy ? step || "Please wait…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
      {trying && <SponsorTryDialog sponsor={trying} onClose={() => setTrying(null)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this sponsor?"
        content={`${removing?.name ?? ""} won't show on the tournament page, live scores or your stream any more.`}
        cancelText="Cancel"
        confirmText="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const gone = removing;
          if (gone) await saveList(sponsors.filter((s) => s.id !== gone.id));
          setRemoving(null);
        }}
      />
    </Paper>
  );
};

export default SponsorsCard;
