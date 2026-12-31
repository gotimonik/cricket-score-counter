import React from "react";
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import {
  AccountTreeRounded,
  BarChartRounded,
  CalculateRounded,
  CampaignRounded,
  CloseRounded,
  CompareArrowsRounded,
  EmojiEventsRounded,
  EventRounded,
  FormatListNumberedRounded,
  GpsFixedRounded,
  GroupsRounded,
  HandshakeRounded,
  LiveTvRounded,
  MonetizationOnRounded,
  PersonRounded,
  ReplayRounded,
  RocketLaunchRounded,
  ScoreboardRounded,
  ShowChartRounded,
  SpeedRounded,
  SportsBaseballRounded,
  SportsCricketRounded,
  StorefrontRounded,
  TableChartRounded,
  TimelineRounded,
  TrendingDownRounded,
  WorkspacePremiumRounded,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import StreamThemePicker from "./share/StreamThemePicker";
import StreamBarPicker from "./share/StreamBarPicker";
import StreamDesignPicker from "./share/StreamDesignPicker";
import StreamPreview from "./share/StreamPreview";
import { canManageBigScreen } from "../utils/bigScreenAccess";
import type { ScreenSettings } from "../utils/screenSettings";
import type { Sponsor } from "../utils/sponsors";
import BigScreenLayout from "./tournament/BigScreenLayout";
import SponsorAnimations from "./tournament/SponsorAnimations";
import UpNextPicker, { sideName } from "./tournament/UpNextPicker";
import type { UpcomingMatch } from "../utils/tournamentFixtures";
import type { OverlayBar } from "../utils/overlayBars";
import type { ScoreStateWirePayload } from "../utils/scoreStateWire";
import {
  loadPhotosOff,
  loadStreamDirect,
  savePhotosOff,
  saveStreamDirect,
  withPhotoChoice,
  type OverlayNextMatch,
  type OverlayPlayerPick,
  type OverlaySceneExtra,
  type OverlaySceneKind,
} from "../utils/streamOverlay";

/**
 * Scorer → stream overlay and TV view: put a card on screen for everyone, for
 * a while or until hidden. Automatic cards (match starting, innings break,
 * result) show by themselves; this is for everything else.
 *
 * A tap first changes only the preview at the top; "Show to viewers" sends
 * what is in it. "Show right away" skips that. The replay and "Back to score
 * bar" never wait.
 */

const DURATIONS = [
  { value: 10, label: "10s" },
  { value: 20, label: "20s" },
  { value: 30, label: "30s" },
  { value: 3600, label: "Until hidden" },
];

const MESSAGES = ["Drinks break", "Rain delay", "Bad light", "Strategic timeout", "Play resumes soon", "Thanks for watching"];

interface Props {
  open: boolean;
  onClose: () => void;
  /** Sends OVERLAY_SCENE_SET for this match. */
  onSend: (scene: { kind: OverlaySceneKind; seconds: number } & OverlaySceneExtra) => boolean | void;
  /** The match as viewers get it, for the preview. Without it everything is sent at once. */
  preview?: { code: string; payload: ScoreStateWirePayload; key?: string };
  /** Colours of the overlay and TV view, for this match (and remembered). */
  theme?: string;
  onTheme?: (theme: string) => void;
  /** Shape of the score bar, for this match (and remembered). */
  bar?: OverlayBar | "";
  onBar?: (bar: OverlayBar | "") => void;
  /** Teams (batting first, first) and their players (empty when not used). */
  squads?: Array<{ team: string; players: string[] }>;
  /** Players on the field now, listed first. */
  onField?: { team: string; name: string }[];
  /** Opens the share sheet (overlay link + setup steps). */
  onGetOverlayLink?: () => void;
  /** Tournament match: offers the tournament's cards. */
  isTournament?: boolean;
  /** The tournament's sponsors; not known: left out. */
  sponsors?: Sponsor[];
  /** Second innings under way. */
  chasing?: boolean;
  /** Shot directions are being recorded. */
  hasShots?: boolean;
  /** Scored with player names. Without: only the cards that need none, and no replay (it needs the overlay link). */
  withPlayers?: boolean;
  /** Fills its page instead of a pop-up: the tournament's control panel (TournamentControls.tsx). */
  embedded?: boolean;
  /** Only `embedded`: above everything, and first in the list. */
  header?: React.ReactNode;
  top?: React.ReactNode;
  /** Only `embedded`: shown instead of "Showing …". */
  problem?: string;
  /** The control panel can also leave the design to the scorer; this is what the scorer picked. */
  scorersDesign?: { theme: string; bar: OverlayBar | "" };
  /** Sponsors on the big screen; missing: as this account may. */
  bigScreen?: boolean;
  /** The tournament's matches still to be played, to pick "Up next" from. */
  upcoming?: UpcomingMatch[];
  /** What plays by itself, for the whole tournament. */
  sponsorSettings?: ScreenSettings;
  onSponsorSettings?: (change: Partial<ScreenSettings>) => void;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <Box component="section" role="group" aria-label={title} sx={{ mt: 2 }}>
    <Typography sx={{ mb: 0.75, fontWeight: 900, fontSize: 12.5, letterSpacing: 0.8, textTransform: "uppercase", color: "#1b5443 !important" }}>
      {title}
    </Typography>
    {children}
  </Box>
);

const grid = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 } as const;
const panelSx = { p: 1.25, borderRadius: 2.5, background: "#fff", border: "1px solid rgba(12,53,88,0.12)", display: "grid", gap: 1 } as const;
const pillSx = { borderRadius: 99, fontWeight: 800, textTransform: "none" } as const;
const darkChipSx = { fontWeight: 800, background: "#0F2E25", color: "#fff", "&:hover": { background: "#1a4638" } } as const;

/** What is in the preview and not with the viewers yet. */
type Draft = {
  bar?: OverlayBar | "";
  theme?: string;
  card?: { kind: OverlaySceneKind; label: string; extra?: OverlaySceneExtra };
};

const StreamControlsDialog: React.FC<Props> = ({
  open,
  onClose,
  onSend,
  preview,
  onGetOverlayLink,
  isTournament,
  sponsors,
  squads = [],
  onField = [],
  chasing = false,
  hasShots = false,
  withPlayers = true,
  theme: liveTheme = "",
  onTheme: onLiveTheme,
  bar: liveBar = "",
  onBar: onLiveBar,
  embedded = false,
  header,
  top,
  problem = "",
  scorersDesign,
  bigScreen: mayBigScreen,
  sponsorSettings,
  onSponsorSettings,
  upcoming,
}) => {
  /** Of `upcoming`: the one in the fields of "Up next". */
  const [nextKey, setNextKey] = React.useState("");
  const { t } = useTranslation();
  const bigScreen = mayBigScreen ?? canManageBigScreen();
  const inheritLabel = scorersDesign ? t("As the scorer picks") : undefined;
  const [seconds, setSeconds] = React.useState(20);
  const [sent, setSent] = React.useState("");
  /** Batting side for the innings cards; "" = whatever is being played. */
  const [side, setSide] = React.useState("");
  const [next, setNext] = React.useState<OverlayNextMatch>({ team1: "", team2: "", info: "" });
  const [message, setMessage] = React.useState({ title: "", detail: "" });
  const [player, setPlayer] = React.useState("");
  const [compare, setCompare] = React.useState(["", ""]);

  const teams = squads.map((s) => s.team).filter(Boolean);
  const squadsWithPlayers = squads.filter((s) => s.players.length > 0);

  React.useEffect(() => {
    if (!sent) return undefined;
    const timer = window.setTimeout(() => setSent(""), 2500);
    return () => window.clearTimeout(timer);
  }, [sent]);

  const [direct, setDirect] = React.useState(loadStreamDirect);
  const previewing = Boolean(preview) && !direct;
  const [draft, setDraft] = React.useState<Draft>({});
  // Closed or switched to "right away": what was only being tried is dropped.
  React.useEffect(() => {
    if (!open || !previewing) setDraft({});
  }, [open, previewing]);
  const bar = draft.bar ?? liveBar;
  const theme = draft.theme ?? liveTheme;
  const designChanged = bar !== liveBar || theme !== liveTheme;
  const pending = designChanged || Boolean(draft.card);
  const onBar = onLiveBar && ((next: OverlayBar | "") => (previewing ? setDraft((d) => ({ ...d, bar: next })) : onLiveBar(next)));
  const onTheme = onLiveTheme && ((next: string) => (previewing ? setDraft((d) => ({ ...d, theme: next })) : onLiveTheme(next)));

  /** Player cards without the photo. */
  const [photosOff, setPhotosOff] = React.useState(loadPhotosOff);
  const sendNow = (kind: OverlaySceneKind, label: string, extra?: OverlaySceneExtra) => {
    if (onSend({ kind, seconds, ...withPhotoChoice(kind, extra, photosOff) }) === false) return;
    setSent(kind === "hide" ? t("Back to the score bar") : t("Showing \"{{card}}\" on screen", { card: label }));
  };
  const send = (kind: OverlaySceneKind, label: string, extra?: OverlaySceneExtra) => {
    if (previewing) setDraft((d) => ({ ...d, card: { kind, label, extra } }));
    else sendNow(kind, label, extra);
  };
  const showToViewers = () => {
    if (bar !== liveBar) onLiveBar?.(bar);
    if (theme !== liveTheme) onLiveTheme?.(theme);
    if (draft.card) sendNow(draft.card.kind, draft.card.label, draft.card.extra);
    else setSent(t("Viewers see the new design"));
    setDraft({});
  };
  const previewPayload = React.useMemo(
    () => preview && { ...preview.payload, overlayTheme: theme || scorersDesign?.theme || undefined, overlayBar: bar || scorersDesign?.bar || undefined },
    [preview, theme, bar, scorersDesign?.theme, scorersDesign?.bar],
  );
  const previewScene = React.useMemo(() => (draft.card ? { kind: draft.card.kind, ...withPhotoChoice(draft.card.kind, draft.card.extra, photosOff) } : null), [draft.card, photosOff]);

  // Players in the dropdowns, as "team index:player index".
  const pickOf = (value: string): OverlayPlayerPick | null => {
    const [ti, pi] = value.split(":").map(Number);
    const squad = value ? squadsWithPlayers[ti] : undefined;
    const name = squad?.players[pi];
    return squad && name ? { team: squad.team, name } : null;
  };
  const picked = pickOf(player);
  const pickA = pickOf(compare[0]);
  const pickB = pickOf(compare[1]);
  // Striker against the other batter and the bowler (onField: striker first).
  const pairs = onField.length > 1 ? onField.slice(1).map((p) => [onField[0], p]) : [];

  const isTried = (kind: OverlaySceneKind, label: string) => draft.card?.kind === kind && draft.card.label === label;
  const tile = (kind: OverlaySceneKind, label: string, icon: React.ReactNode, color: string, extra?: OverlaySceneExtra, disabledHint = "", tall = false) => (
    <ButtonBase
      key={label}
      disabled={Boolean(disabledHint)}
      data-ga-click={`stream_card_${kind}`}
      aria-pressed={previewing ? isTried(kind, t(label)) : undefined}
      // In the preview a second tap takes the card away again.
      onClick={() => (isTried(kind, t(label)) ? setDraft((d) => ({ ...d, card: undefined })) : send(kind, t(label), extra))}
      sx={{
        minHeight: 56,
        px: 1,
        py: 0.75,
        gap: 1,
        display: "flex",
        // Three in a row: the label goes under the icon, so it has the whole width.
        flexDirection: tall ? "column" : "row",
        justifyContent: tall ? "center" : "flex-start",
        textAlign: tall ? "center" : "left",
        borderRadius: 2.5,
        border: "1px solid",
        borderColor: isTried(kind, t(label)) ? "#b8862b" : "rgba(12,53,88,0.12)",
        background: disabledHint ? "#e9edf0" : isTried(kind, t(label)) ? "#fdf6e0" : "#fff",
        "&:hover": { background: "#fbf6e6", borderColor: "#D9B45A" },
      }}
    >
      <Box sx={{ width: 34, height: 34, flex: "none", borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: disabledHint ? "#7b8794" : color, "& svg": { fontSize: 20 } }}>
        {icon}
      </Box>
      <Box sx={{ minWidth: 0, maxWidth: "100%" }}>
        <Typography sx={{ fontWeight: 850, fontSize: 13.5, lineHeight: 1.2, overflowWrap: "anywhere", color: "#0c3558 !important" }}>{t(label)}</Typography>
        {disabledHint && <Typography sx={{ fontWeight: 600, fontSize: 11.5, lineHeight: 1.2, color: "#4a5867 !important" }}>{disabledHint}</Typography>}
      </Box>
    </ButtonBase>
  );
  const playerSelect = (label: string, value: string, onChange: (value: string) => void) => (
    <TextField
      select
      size="small"
      fullWidth
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      SelectProps={{ native: true }}
      InputLabelProps={{ shrink: true }}
    >
      <option value="" />
      {squadsWithPlayers.map((s, ti) => (
        <optgroup key={s.team} label={s.team}>
          {s.players.map((name, pi) => (
            <option key={name} value={`${ti}:${pi}`}>
              {name}
            </option>
          ))}
        </optgroup>
      ))}
    </TextField>
  );

  const innings: OverlaySceneExtra | undefined = side ? { team: side } : undefined;
  // The bowling card is named after the side that bowls.
  const bowlingSide: OverlaySceneExtra | undefined = side ? { team: teams.find((team) => team !== side) } : undefined;
  const shotHint = hasShots ? "" : t("Turn on shot tracking");

  const inside = (
    <>
      {embedded ? header : <DialogTitle sx={{ fontWeight: 900, pr: 6, display: "flex", alignItems: "center", gap: 1 }}>
        <LiveTvRounded sx={{ color: "#e53935" }} />
        {t("Show on stream")}
        <IconButton onClick={onClose} aria-label={t("Close")} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>}
      {previewing && preview && previewPayload && open && (
        <Box role="group" aria-label={t("Preview")} sx={{ flex: "none", px: 2, pt: 1.5, pb: 1, background: "#fff", borderBottom: "1px solid rgba(12,53,88,0.12)" }}>
          <StreamPreview code={preview.code} overlayKey={preview.key} sponsorLook={sponsorSettings?.sponsorLook} payload={previewPayload} scene={previewScene} />
          <Box sx={{ mt: 0.75, minHeight: 32, display: "flex", alignItems: "center", gap: 1 }}>
            <Typography aria-live="polite" sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere", fontWeight: 700, fontSize: 13, lineHeight: 1.3, color: "#33475b !important" }}>
              {pending ? t("Only you see this preview. Viewers see it when you tap \"Show to viewers\".") : t("Pick a design or a card below to try it here first.")}
            </Typography>
            {pending && (
              <Button size="small" data-ga-click="stream_preview_undo" onClick={() => setDraft({})} sx={{ ...pillSx, flex: "none" }}>
                {t("Undo")}
              </Button>
            )}
          </Box>
        </Box>
      )}
      <DialogContent sx={{ pb: 2.5, px: 2, bgcolor: "#f3f6f8", ...(embedded ? { pt: "12px !important" } : {}) }}>
        {embedded && top && <Box sx={{ mb: 1.5 }}>{top}</Box>}
        {preview && (
          <Box component="label" sx={{ mb: 1.5, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, cursor: "pointer" }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0c3558 !important" }}>{t("Show right away")}</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: 12.5, lineHeight: 1.35, color: "#526274 !important" }}>{t("Without a preview: what you tap goes to viewers at once.")}</Typography>
            </Box>
            <Switch
              checked={direct}
              onChange={(_, on) => {
                setDirect(on);
                saveStreamDirect(on);
              }}
              inputProps={{ "aria-label": t("Show right away"), ...({ "data-ga-click": "stream_direct" } as object) }}
            />
          </Box>
        )}
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#0c3558 !important" }}>{t("Show for")}</Typography>
          <ToggleButtonGroup size="small" exclusive value={seconds} onChange={(_, v: number | null) => v && setSeconds(v)}>
            {DURATIONS.map((d) => (
              <ToggleButton key={d.value} value={d.value} sx={{ textTransform: "none", fontWeight: 800, px: 1.25 }}>
                {t(d.label)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Box>

        {bigScreen && isTournament && sponsorSettings && onSponsorSettings && (
          <Section title={t("On the big screen")}>
            <BigScreenLayout settings={sponsorSettings} onSettings={onSponsorSettings} hasSponsors={Boolean(sponsors?.length)} />
          </Section>
        )}

        {bigScreen && isTournament && sponsors && (
          <Section title={t("Sponsor animations")}>
            <SponsorAnimations
              sponsors={sponsors}
              onPlayCue={(cue, label) => sendNow("sponsor", label, { cue })}
              onPlaySponsor={(s) => sendNow("sponsor", s.name, { sponsor: s.id })}
              onStop={() => sendNow("hide", "")}
              settings={sponsorSettings}
              matchTheme={theme || scorersDesign?.theme || ""}
              onSettings={onSponsorSettings}
            />
          </Section>
        )}

        {withPlayers && (
          <Section title={t("Instant replay")}>
            <Button
              data-ga-click="stream_replay"
              variant="contained"
              disableElevation
              fullWidth
              startIcon={<ReplayRounded />}
              onClick={() => sendNow("replay", t("Replay"))}
              sx={{ ...pillSx, background: "#b71c1c", color: "#fff", "&:hover": { background: "#8e1414" } }}
            >
              {t("Show the last ball again")}
            </Button>
            <Typography sx={{ mt: 0.75, fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
              {t("Tap right after the ball. The Android phone that films plays its last 10 seconds in slow motion. In OBS only the REPLAY graphic shows: start the replay itself in OBS.")}
            </Typography>
          </Section>
        )}

        {onBar && onTheme && (
          <Section title={t("Ready-made designs")}>
            <StreamDesignPicker
              bar={bar || scorersDesign?.bar || ""}
              theme={theme || scorersDesign?.theme || ""}
              onPick={(nextBar, nextTheme) => {
                onBar(nextBar);
                onTheme(nextTheme);
              }}
            />
          </Section>
        )}

        {onBar && (
          <Section title={t("Score bar design")}>
            <StreamBarPicker value={bar} onChange={onBar} theme={theme || scorersDesign?.theme || ""} inheritLabel={inheritLabel} />
            <Typography sx={{ mt: 0.75, fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
              {t("Works with every theme. Upright videos keep the stacked score bar.")}
            </Typography>
          </Section>
        )}

        {onTheme && (
          <Section title={t("Theme")}>
            <StreamThemePicker value={theme} onChange={onTheme} inheritLabel={inheritLabel} />
            <Typography sx={{ mt: 0.75, fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
              {previewing
                ? t("For the score bar, cards and animations, on your stream, in TV view and on the live score page.")
                : t("Changes the score bar, cards and animations right away, on your stream, in TV view and on the live score page.")}
            </Typography>
          </Section>
        )}

        <Section title={t("Match")}>
          <Box sx={grid}>
            {tile("summary", "Match summary", <ScoreboardRounded />, "#185a9d")}
            {tile("equation", chasing ? "Runs needed" : "Projected score", <CalculateRounded />, "#c2410c")}
            {tile("teams", "Team comparison", <CompareArrowsRounded />, "#0f766e")}
            {bigScreen && withPlayers && tile("crease", "At the crease", <SportsCricketRounded />, "#0F2E25")}
            {withPlayers && tile("mvp", "Top performers", <WorkspacePremiumRounded />, "#b8862b")}
          </Box>
        </Section>

        <Section title={t("Innings")}>
          {teams.length === 2 && (
            <Box role="radiogroup" aria-label={t("Which innings")} sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mb: 1 }}>
              {["", ...teams].map((team) => (
                <Chip
                  key={team || "now"}
                  role="radio"
                  aria-checked={side === team}
                  label={team ? t("{{team}} batting", { team }) : t("Now")}
                  variant={side === team ? "filled" : "outlined"}
                  onClick={() => setSide(team)}
                  sx={side === team ? darkChipSx : { fontWeight: 800, background: "#fff", maxWidth: "100%" }}
                />
              ))}
            </Box>
          )}
          <Box sx={grid}>
            {withPlayers && tile("batting", "Batting card", <SportsCricketRounded />, "#2e7d32", innings)}
            {withPlayers && tile("bowling", "Bowling card", <SportsBaseballRounded />, "#7b3fe4", bowlingSide)}
            {withPlayers && tile("partnership", "All partnerships", <HandshakeRounded />, "#e07a00", innings)}
            {tile("fow", "Fall of wickets", <TrendingDownRounded />, "#d32f2f", innings)}
            {tile("overs", "Last 5 overs", <TimelineRounded />, "#1e88e5", innings)}
            {withPlayers && tile("wagon", "Wagon wheel", <GpsFixedRounded />, "#2f7a3f", innings, shotHint)}
          </Box>
        </Section>

        <Section title={t("Graphs")}>
          <Box sx={{ ...grid, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            {tile("manhattan", "Manhattan", <BarChartRounded />, "#b8862b", undefined, "", true)}
            {tile("worm", "Worm", <ShowChartRounded />, "#0f766e", undefined, "", true)}
            {tile("runrate", "Run rate", <SpeedRounded />, "#185a9d", undefined, "", true)}
          </Box>
        </Section>

        {squadsWithPlayers.length > 0 && (
          <Section title={t("Players")}>
            <Box sx={{ display: "grid", gap: 1 }}>
              <Box component="label" sx={{ ...panelSx, display: "flex", alignItems: "center", cursor: "pointer" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 900, fontSize: 14.5, color: "#0c3558 !important" }}>{t("Player photos")}</Typography>
                  <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, color: "#526274 !important" }}>{t("Off: player cards show only the details.")}</Typography>
                </Box>
                <Switch
                  checked={!photosOff}
                  onChange={(_, on) => {
                    setPhotosOff(!on);
                    savePhotosOff(!on);
                  }}
                  inputProps={{ "aria-label": t("Player photos") }}
                />
              </Box>
              <Box role="group" aria-label={t("Player card")} sx={panelSx}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <PersonRounded sx={{ color: "#b8862b" }} />
                  <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 14.5 }}>{t("Player card")}</Typography>
                </Box>
                {onField.length > 0 && (
                  <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                    {onField.map((p) => (
                      <Chip key={`${p.team}-${p.name}`} label={p.name} onClick={() => send("player", p.name, { player: p })} data-ga-click="stream_card_player" sx={darkChipSx} />
                    ))}
                  </Box>
                )}
                {playerSelect(t("Any player"), player, setPlayer)}
                <Box sx={{ display: "flex", gap: 1 }}>
                  <Button data-ga-click="stream_card_player" variant="contained" disableElevation fullWidth disabled={!picked} onClick={() => picked && send("player", picked.name, { player: picked })} sx={pillSx}>
                    {previewing ? t("Preview card") : t("Show card")}
                  </Button>
                  {hasShots && (
                    <Button
                      data-ga-click="stream_card_player_wagon"
                      variant="contained"
                      disableElevation
                      fullWidth
                      disabled={!picked}
                      onClick={() => picked && send("wagon", `${picked.name} · ${t("Wagon wheel")}`, { player: picked })}
                      sx={pillSx}
                    >
                      {t("Wagon wheel")}
                    </Button>
                  )}
                </Box>
              </Box>

              <Box role="group" aria-label={t("Compare players")} sx={panelSx}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <CompareArrowsRounded sx={{ color: "#c2410c" }} />
                  <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 14.5 }}>{t("Compare players")}</Typography>
                </Box>
                {pairs.length > 0 && (
                  <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                    {pairs.map(([a, b]) => (
                      <Chip
                        key={`${a.name}-${b.team}-${b.name}`}
                        label={`${a.name} v ${b.name}`}
                        onClick={() => send("compare", `${a.name} v ${b.name}`, { players: [a, b] })}
                        data-ga-click="stream_card_compare_pair"
                        sx={darkChipSx}
                      />
                    ))}
                  </Box>
                )}
                <Box sx={{ display: "flex", gap: 1 }}>
                  {playerSelect(t("Player 1"), compare[0], (v) => setCompare((c) => [v, c[1]]))}
                  {playerSelect(t("Player 2"), compare[1], (v) => setCompare((c) => [c[0], v]))}
                </Box>
                <Button
                  data-ga-click="stream_card_compare"
                  variant="contained"
                  disableElevation
                  disabled={!pickA || !pickB || compare[0] === compare[1]}
                  onClick={() => pickA && pickB && send("compare", `${pickA.name} v ${pickB.name}`, { players: [pickA, pickB] })}
                  sx={pillSx}
                >
                  {t("Compare")}
                </Button>
              </Box>

              <Box sx={grid}>
                {squadsWithPlayers.length === 2 && tile("squads", "Both teams", <GroupsRounded />, "#0F2E25")}
                {squadsWithPlayers.map((s) => tile("squad", s.team, <GroupsRounded />, "#1f5443", { team: s.team }))}
              </Box>
            </Box>
          </Section>
        )}

        {isTournament && (
          <Section title={t("Tournament")}>
            <Box sx={grid}>
              {tile("points", "Points table", <TableChartRounded />, "#185a9d")}
              {tile("fixtures", "Upcoming matches", <FormatListNumberedRounded />, "#00897b")}
              {tile("topRuns", "Most runs", <EmojiEventsRounded />, "#e07a00")}
              {tile("topWickets", "Most wickets", <AccountTreeRounded />, "#7b3fe4")}
              {tile("topSixes", "Most sixes", <RocketLaunchRounded />, "#c2185b")}
              {tile("toss", "Toss result", <MonetizationOnRounded />, "#b8862b")}
              {tile("sponsors", "Sponsors", <StorefrontRounded />, "#0F2E25", undefined, sponsors?.length === 0 ? t("Add them on the tournament page") : "")}
            </Box>
          </Section>
        )}

        <Section title={t("Messages")}>
          <Box sx={{ display: "grid", gap: 1 }}>
            <Box role="group" aria-label={t("Message")} sx={panelSx}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <CampaignRounded sx={{ color: "#d32f2f" }} />
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 14.5 }}>{t("Message")}</Typography>
              </Box>
              <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                {MESSAGES.map((title) => (
                  <Chip key={title} label={t(title)} onClick={() => send("message", t(title), { message: { title: t(title), detail: "", ...(title === "Drinks break" ? { cue: "drinks" as const } : {}) } })} data-ga-click="stream_card_message" sx={darkChipSx} />
                ))}
              </Box>
              <TextField size="small" label={t("Your own message")} value={message.title} inputProps={{ maxLength: 40 }} onChange={(e) => setMessage((m) => ({ ...m, title: e.target.value }))} />
              <TextField size="small" label={t("Second line (optional)")} value={message.detail} inputProps={{ maxLength: 100 }} onChange={(e) => setMessage((m) => ({ ...m, detail: e.target.value }))} />
              <Button data-ga-click="stream_card_message_own" variant="contained" disableElevation disabled={!message.title.trim()} onClick={() => send("message", message.title.trim(), { message })} sx={pillSx}>
                {previewing ? t("Preview message") : t("Show message")}
              </Button>
            </Box>

            <Box role="group" aria-label={t("Up next")} sx={panelSx}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <EventRounded sx={{ color: "#00897b" }} />
                <Typography sx={{ fontWeight: 900, color: "#0c3558 !important", fontSize: 14.5 }}>{t("Up next")}</Typography>
              </Box>
              {upcoming && upcoming.length > 0 && (
                <>
                  <Typography sx={{ fontWeight: 600, fontSize: 12.5, color: "#526274 !important" }}>{previewing ? t("Tap a match to try it in the preview.") : t("Tap a match to show it.")}</Typography>
                  <UpNextPicker
                    matches={upcoming}
                    chosen={nextKey}
                    onPick={(m) => {
                      // A time typed before stays; a match's own name gives way to the next one's.
                      const typed = next.info && !upcoming.some((u) => u.label === next.info) ? next.info : "";
                      const card = { team1: sideName(m.team1), team2: sideName(m.team2), info: typed || m.label };
                      setNextKey(m.key);
                      setNext(card);
                      send("next", t("Up next"), { next: card });
                    }}
                  />
                  <Typography sx={{ mt: 0.5, fontWeight: 600, fontSize: 12.5, color: "#526274 !important" }}>{t("Or type it yourself, for example with a time:")}</Typography>
                </>
              )}
              <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                <TextField size="small" label={t("Team 1")} value={next.team1} inputProps={{ maxLength: 60 }} onChange={(e) => {
                  setNextKey("");
                  setNext((n) => ({ ...n, team1: e.target.value }));
                }} fullWidth />
                <Typography sx={{ fontWeight: 800, color: "#6b7785 !important" }}>{t("vs")}</Typography>
                <TextField size="small" label={t("Team 2")} value={next.team2} inputProps={{ maxLength: 60 }} onChange={(e) => {
                  setNextKey("");
                  setNext((n) => ({ ...n, team2: e.target.value }));
                }} fullWidth />
              </Box>
              <TextField
                size="small"
                label={t("Time or note (optional)")}
                placeholder={t("e.g. Starts 4:30 PM · Semi-final")}
                value={next.info}
                inputProps={{ maxLength: 80 }}
                onChange={(e) => setNext((n) => ({ ...n, info: e.target.value }))}
              />
              <Button data-ga-click="stream_card_next" variant="contained" disableElevation disabled={!next.team1.trim() || !next.team2.trim()} onClick={() => send("next", t("Up next"), { next })} sx={pillSx}>
                {previewing ? t("Preview \"Up next\"") : t("Show \"Up next\"")}
              </Button>
            </Box>
          </Box>
        </Section>

        <Typography sx={{ mt: 2, textAlign: "center", fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
          {t("Cards show on your live stream and in TV view. \"Match starting\", \"Innings break\" and \"Result\" show by themselves.")}
        </Typography>
        {!withPlayers && (
          <Typography sx={{ mt: 0.75, textAlign: "center", fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
            {t("Batting, bowling and player cards need a match scored with player names.")}
          </Typography>
        )}
        {onGetOverlayLink && (
          <Typography sx={{ mt: 0.75, textAlign: "center", fontSize: 12.5, fontWeight: 600, color: "#526274 !important" }}>
            {t("Not streaming yet?")}{" "}
            <Box
              component="button"
              type="button"
              onClick={onGetOverlayLink}
              sx={{ border: 0, background: "none", p: 0, font: "inherit", fontWeight: 800, color: "#185a9d", cursor: "pointer", textDecoration: "underline" }}
            >
              {t("Get the overlay link")}
            </Box>
          </Typography>
        )}
      </DialogContent>
      {/* Always in reach, however far the list is scrolled. */}
      <DialogActions sx={{ justifyContent: "space-between" }}>
        <Typography role="status" sx={{ flex: 1, minWidth: 0, lineHeight: 1.25, overflowWrap: "anywhere", fontWeight: 800, fontSize: 13, color: "#2e7d32 !important" }}>
          {problem ? <Box component="span" sx={{ color: "#b3261e" }}>{problem}</Box> : sent}
        </Typography>
        <Button
          data-ga-click="stream_card_hide"
          variant={previewing ? "outlined" : "contained"}
          disableElevation
          onClick={() => {
            sendNow("hide", "");
            setDraft((d) => ({ ...d, card: undefined }));
          }}
          sx={{ ...pillSx, flex: "none" }}
        >
          {t("Back to score bar")}
        </Button>
        {previewing && (
          <Button data-ga-click="stream_preview_show" variant="contained" disableElevation disabled={!pending} onClick={showToViewers} sx={{ ...pillSx, flex: "none" }}>
            {t("Show to viewers")}
          </Button>
        )}
      </DialogActions>
    </>
  );
  if (embedded)
    return (
      <Box sx={{ position: "fixed", inset: 0, fontFamily: (theme) => theme.typography.fontFamily, display: "flex", justifyContent: "center", background: "#0b1f19" }}>
        <Box sx={{ width: "100%", maxWidth: 760, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", background: "#fff" }}>{inside}</Box>
      </Box>
    );
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={previewing ? "sm" : "xs"} PaperProps={{ sx: { borderRadius: 4, overflow: "hidden" } }}>
      {inside}
    </Dialog>
  );
};

export default StreamControlsDialog;
