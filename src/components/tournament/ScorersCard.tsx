import React from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import { PersonAddAlt1Rounded } from "@mui/icons-material";
import ScorerService, { type ScorersResponse, type TournamentScorer } from "../../services/ScorerService";
import { APP_URL } from "../../utils/constant";
import { hasNewAppFeatures } from "../../utils/platform";
import { copyText, shareNative } from "../../utils/share";
import ConfirmDialog from "../ConfirmDialog";
import { ghostButtonSx, pavilionSectionSx, goldButtonSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";

/** Organizer only: people who may score this tournament's matches, and the link to invite them. */
const ScorersCard: React.FC<{ tournamentId: string; tournamentName: string }> = ({ tournamentId, tournamentName }) => {
  const [data, setData] = React.useState<ScorersResponse | null>(null);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [removing, setRemoving] = React.useState<TournamentScorer | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setData(null);
    ScorerService.list(tournamentId)
      .then((r) => !cancelled && setData(r))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't load the scorers."));
    return () => {
      cancelled = true;
    };
  }, [tournamentId]);

  const run = async (action: () => Promise<ScorersResponse>, done = "") => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = await action();
      setData(next);
      setNotice(done);
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    const token = data?.inviteToken || (await run(() => ScorerService.createInvite(tournamentId)))?.inviteToken;
    if (!token) return;
    const url = `${APP_URL}/scorer-invite/${encodeURIComponent(tournamentId)}?k=${encodeURIComponent(token)}`;
    const outcome = await shareNative({ title: `Score ${tournamentName}`, text: `Help score ${tournamentName}. Open this link and sign in:`, url });
    if (outcome === "unsupported") setNotice((await copyText(url)) ? "Invite link copied. Send it to your scorers." : url);
  };

  // Until the new apps are out: only for organizers who invited people already.
  const canInvite = hasNewAppFeatures();
  if (!canInvite && !data?.scorers.length && !data?.inviteToken) return null;

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK }}>Scorers</Typography>
          <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
            {canInvite ? "Playing on two grounds? Invite people to start and score matches." : "People who can start and score matches."} They can't change teams, fixtures or settings, and don't see phone numbers.
          </Typography>
        </Box>
        {canInvite && (
          <Button data-ga-click="scorer_invite" variant="contained" startIcon={<PersonAddAlt1Rounded />} disabled={busy || !data} onClick={share} sx={{ ...goldButtonSx, flex: "none" }}>
            Invite scorers
          </Button>
        )}
      </Stack>
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mt: 1.5, overflowWrap: "anywhere" }}>{notice}</Alert>}
      {data && data.scorers.length > 0 && (
        <Stack component="ul" spacing={0.75} sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5 }}>
          {data.scorers.map((s) => (
            <Stack component="li" key={s.userId} direction="row" alignItems="center" spacing={1} sx={{ px: 1.25, py: 0.75, ...softCardSx, borderRadius: 3 }}>
              <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 800, color: "#0F2E25", overflowWrap: "anywhere" }}>{s.name}</Typography>
              <Button size="small" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => setRemoving(s)} sx={{ flex: "none", textTransform: "none", fontWeight: 800, color: "#b42318" }}>
                Remove
              </Button>
            </Stack>
          ))}
        </Stack>
      )}
      {data?.inviteToken && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap", alignItems: "center" }}>
          <Typography sx={{ flex: "1 1 200px", fontSize: 14, color: SOFT }}>Anyone with the invite link can join until you turn it off.</Typography>
          <Button size="small" disabled={busy} onClick={() => run(() => ScorerService.deleteInvite(tournamentId), "The invite link is off. People who already joined can still score.")} sx={{ ...ghostButtonSx, minHeight: { xs: 36, sm: 40 } }}>
            Turn off link
          </Button>
        </Stack>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove this scorer?"
        content={`${removing?.name ?? ""} won't be able to score ${tournamentName} any more.${data?.inviteToken ? " The invite link is turned off too, so they can't join again with it." : ""}`}
        cancelText="Cancel"
        confirmText="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const who = removing;
          if (!who) return;
          await run(async () => {
            if (data?.inviteToken) await ScorerService.deleteInvite(tournamentId);
            return ScorerService.remove(tournamentId, who.userId);
          }, `${who.name} was removed.`);
          setRemoving(null);
        }}
      />
    </Paper>
  );
};

export default ScorersCard;
