import React from "react";
import {
  Alert,
  Box,
  Button,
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
import { AddRounded, ArrowDownwardRounded, ArrowUpwardRounded, ImageRounded } from "@mui/icons-material";
import MediaService from "../../services/MediaService";
import TournamentService from "../../services/TournamentService";
import { LOGO_ACCEPTED_TYPES, resizeLogoToDataUrl } from "../../utils/imageResize";
import { isLightLogo, MAX_SPONSORS, type Sponsor } from "../../utils/sponsors";
import ConfirmDialog from "../ConfirmDialog";
import { ghostButtonSx, ghostIconButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";
import SponsorLogo from "./SponsorLogo";

type Draft = Sponsor & { logoData?: string };
const EMPTY: Draft = { id: "", name: "", logoUrl: "", link: "", dark: false };
const messageOf = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

/** Organizer only: the tournament's sponsors, in order. The first is the main sponsor. */
const SponsorsCard: React.FC<{ tournamentId: string; sponsors: Sponsor[]; onSaved: (sponsors: Sponsor[]) => void }> = ({ tournamentId, sponsors, onSaved }) => {
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [removing, setRemoving] = React.useState<Sponsor | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [draftError, setDraftError] = React.useState("");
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
  const saveDraft = async () => {
    if (!draft) return;
    setDraftError("");
    setBusy(true);
    const { logoData, ...sponsor } = draft;
    try {
      if (logoData) sponsor.logoUrl = await MediaService.uploadImage(logoData, "sponsor");
    } catch (e) {
      setBusy(false);
      setDraftError(messageOf(e, "Couldn't upload the logo."));
      return;
    }
    const isNew = !sponsors.some((s) => s.id === sponsor.id);
    const problem = await save(isNew ? [...sponsors, sponsor] : sponsors.map((s) => (s.id === sponsor.id ? sponsor : s)));
    if (problem) setDraftError(problem);
    else setDraft(null);
  };
  const edit = (next: Draft) => {
    setDraftError("");
    setDraft(next);
  };

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK }}>Sponsors</Typography>
          <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
            Their logos show on the tournament page, the live score page, TV view and your live stream.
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
              </Box>
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flex: "none" }}>
                <IconButton aria-label={`Move ${s.name} up`} disabled={busy || i === 0} onClick={() => move(i, i - 1)} sx={{ ...ghostIconButtonSx, width: 40, height: 40 }}>
                  <ArrowUpwardRounded fontSize="small" />
                </IconButton>
                <IconButton aria-label={`Move ${s.name} down`} disabled={busy || i === sponsors.length - 1} onClick={() => move(i, i + 1)} sx={{ ...ghostIconButtonSx, width: 40, height: 40 }}>
                  <ArrowDownwardRounded fontSize="small" />
                </IconButton>
                <Button size="small" aria-label={`Edit ${s.name}`} disabled={busy} onClick={() => edit(s)} sx={{ textTransform: "none", fontWeight: 800, color: "#0F2E25" }}>Edit</Button>
                <Button size="small" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => setRemoving(s)} sx={{ textTransform: "none", fontWeight: 800, color: "#b42318" }}>Remove</Button>
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}
      <Typography sx={{ mt: 1.25, fontSize: 13.5, color: SOFT }}>
        Paid sponsors on a YouTube stream: tick "paid promotion" in the video's details, and check YouTube's rules on sponsors.
      </Typography>

      <Dialog open={Boolean(draft)} onClose={() => !busy && setDraft(null)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 4 } }}>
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
            {draftError && <Alert severity="error" sx={{ mt: 1.5 }}>{draftError}</Alert>}
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button disabled={busy} onClick={() => setDraft(null)} sx={ghostButtonSx}>Cancel</Button>
          <Button data-ga-click="sponsor_save" variant="contained" disabled={busy || !draft?.name.trim()} onClick={saveDraft} sx={goldButtonSx}>
            {busy ? "Please wait…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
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
