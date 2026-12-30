import React from "react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import { ContentCopyRounded, OpenInNewRounded } from "@mui/icons-material";
import { Capacitor } from "@capacitor/core";
import TournamentService from "../../services/TournamentService";
import { APP_URL } from "../../utils/constant";
import { copyText } from "../../utils/share";
import { ghostButtonSx, goldButtonSx, pavilionSectionSx } from "../ui/Pavilion";
import { INK, SOFT, SOFT_SECTION_BACKGROUND, softCardSx } from "./softCard";

/** Organizer only: the ground's big screen and the control panel that goes with it. */
const BigScreenCard: React.FC<{ tournamentId: string }> = ({ tournamentId }) => {
  const [token, setToken] = React.useState("");
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const load = React.useCallback(async () => {
    setError("");
    try {
      setToken(await TournamentService.screenToken(tournamentId));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Couldn't get the big screen link.");
    }
  }, [tournamentId]);
  React.useEffect(() => {
    setToken("");
    void load();
  }, [load]);

  const origin = Capacitor.isNativePlatform() ? APP_URL : window.location.origin;
  const links = [
    {
      id: "screen",
      title: "Big screen",
      text: "Open it on the computer that is connected to the projector or LED wall. It shows the match that is on and moves to the next one by itself.",
      open: "Open big screen",
      url: `${origin}/screen/${encodeURIComponent(token)}`,
    },
    {
      id: "panel",
      title: "Control panel",
      text: "Open it on a phone or another computer: one tap shows a card, plays a sponsor or turns the commentary off on the big screen, while the scorer keeps scoring.",
      open: "Open control panel",
      url: `${origin}/panel/tournament?key=${encodeURIComponent(token)}`,
    },
  ];
  const copy = async (title: string, url: string) => setNotice((await copyText(url)) ? `${title} link copied.` : url);

  return (
    <Paper elevation={0} sx={{ ...pavilionSectionSx, mt: 2, background: SOFT_SECTION_BACKGROUND }}>
      <Typography variant="h6" component="h2" sx={{ fontWeight: 800, color: INK }}>Big screen at the ground</Typography>
      <Typography sx={{ color: SOFT, fontSize: 14.5 }}>
        Live score for everyone at the ground. On a four, six, wicket or drinks break, its sponsor plays with picture and sound.
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mt: 1.5 }} action={<Button color="inherit" size="small" data-loads onClick={() => void load()}>Try again</Button>}>
          {error}
        </Alert>
      )}
      <Box sx={{ mt: 1.5, display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {links.map((l, i) => (
          <Stack key={l.id} spacing={1} sx={{ p: 1.5, ...softCardSx, borderRadius: 3 }}>
            <Typography component="h3" sx={{ fontWeight: 800, fontSize: 15.5, color: "#0F2E25" }}>{l.title}</Typography>
            <Typography sx={{ flex: 1, fontSize: 14, color: SOFT }}>{l.text}</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button data-ga-click={`big_screen_open_${l.id}`} variant="contained" component="a" href={token ? l.url : undefined} target="_blank" rel="noopener" disabled={!token} startIcon={<OpenInNewRounded />} sx={i ? ghostButtonSx : goldButtonSx}>
                {l.open}
              </Button>
              <Button data-ga-click={`big_screen_copy_${l.id}`} disabled={!token} startIcon={<ContentCopyRounded />} onClick={() => void copy(l.title, l.url)} sx={ghostButtonSx}>
                Copy link
              </Button>
            </Stack>
          </Stack>
        ))}
      </Box>
      {notice && <Alert severity="success" sx={{ mt: 1.5, overflowWrap: "anywhere" }}>{notice}</Alert>}
      <Typography sx={{ mt: 1.25, fontSize: 13.5, color: SOFT }}>
        Keep both links to yourself: whoever has one can control the screen. With matches on two grounds at once, it shows the one that started last.
      </Typography>
    </Paper>
  );
};

export default BigScreenCard;
